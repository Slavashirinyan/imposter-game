package com.imposter.lan

import android.app.Activity
import android.os.Bundle
import android.webkit.*
import android.view.WindowManager
import org.json.JSONObject
import java.net.*
import java.io.*
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicInteger

class MainActivity : Activity() {
    private var upload: ValueCallback<Array<android.net.Uri>>? = null
    private lateinit var web: WebView
    private val pool = Executors.newCachedThreadPool()
    private val outgoing = Executors.newSingleThreadExecutor()
    private val peers = ConcurrentHashMap<String, Socket>()
    private val pending = ConcurrentHashMap<String, String>()
    private val seq = AtomicInteger()
    private var server: ServerSocket? = null
    private var udp: DatagramSocket? = null
    @Volatile private var active = true
    private fun emit(event: String, value: String = "", id: String = "") {
        runOnUiThread { if(active) web.evaluateJavascript("window.lanEvent(${JSONObject.quote(event)},${JSONObject.quote(value)},${JSONObject.quote(id)})", null) }
    }
    private var edgeInfo = ""
    private fun sendInsets() {
        if (active && edgeInfo.isNotEmpty()) {
            web.evaluateJavascript("window.caseInsets && window.caseInsets($edgeInfo)", null)
        }
    }
    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        acceptOAuth(intent)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        web = WebView(this).apply {
            setBackgroundColor(android.graphics.Color.rgb(39, 31, 24))
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            webChromeClient = object : WebChromeClient() {
                override fun onShowFileChooser(view: WebView, callback: ValueCallback<Array<android.net.Uri>>, params: WebChromeClient.FileChooserParams): Boolean {
                    if (view.url != "https://appassets.androidplatform.net/index.html" || upload != null) return false
                    upload = callback
                    val pick = android.content.Intent(android.content.Intent.ACTION_OPEN_DOCUMENT).apply {
                        addCategory(android.content.Intent.CATEGORY_OPENABLE)
                        type = "image/*"
                    }
                    try { startActivityForResult(pick, 6906) } catch (_: Exception) { upload = null; return false }
                    return true
                }
            }
            webViewClient = object : WebViewClient() {
                override fun onPageFinished(view: WebView, url: String) {
                    sendInsets()
                }
                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                    val path = request.url.path.orEmpty()
                    if (request.url.scheme == "https" && request.url.host == "appassets.androidplatform.net") {
                        // Keep the application origin entirely local, including binary artwork and audio.
                        val valid = path in listOf("/index.html", "/dictionary.js", "/releases.js", "/beta3.js", "/news/editions.js") ||
                            path.matches(Regex("/case/[a-zA-Z0-9_-]+[.](js|css|svg|png|woff2|ogg)"))
                        val mime = when (path.substringAfterLast('.')) {
                            "js" -> "application/javascript"
                            "css" -> "text/css"
                            "svg" -> "image/svg+xml"
                            "png" -> "image/png"
                            "woff2" -> "font/woff2"
                            "ogg" -> "audio/ogg"
                            else -> "text/html"
                        }
                        val encoding = if (mime in listOf("image/png","font/woff2","audio/ogg")) null else "UTF-8"
                        if (valid) try {
                            return WebResourceResponse(mime, encoding, assets.open(path.drop(1)))
                        } catch (_: IOException) { /* Missing bundled resource. */ }
                        return WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", emptyMap(), null)
                    }
                    return super.shouldInterceptRequest(view, request)
                }
                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                    val uri = request.url
                    if (uri.scheme == "https" && (uri.host in listOf("github.com", "t.me") ||
                            uri.toString().matches(Regex("https://imposter-server-v2[.]imposter-64a7ce48[.]workers[.]dev/api/v5/open[?]state=[a-f0-9]{64}")))) {
                        runCatching { startActivity(android.content.Intent(android.content.Intent.ACTION_VIEW, uri)) }
                    }
                    return true
                }
            }
            addJavascriptInterface(Bridge(), "NativeLAN")
        }
        if (android.os.Build.VERSION.SDK_INT >= 30) {
            window.setDecorFitsSystemWindows(false)
            window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_NOTHING)
            window.statusBarColor = android.graphics.Color.TRANSPARENT
            window.navigationBarColor = android.graphics.Color.TRANSPARENT
            window.isNavigationBarContrastEnforced = false
            window.isStatusBarContrastEnforced = false
        }
        web.isVerticalScrollBarEnabled = false
        web.isHorizontalScrollBarEnabled = false
        val root = android.widget.FrameLayout(this)
        root.setBackgroundColor(android.graphics.Color.rgb(39, 31, 24))
        root.addView(web, android.widget.FrameLayout.LayoutParams(-1, -1))
        if (android.os.Build.VERSION.SDK_INT >= 30) {
            root.setOnApplyWindowInsetsListener { _, insets ->
                val safe = insets.getInsets(android.view.WindowInsets.Type.systemBars() or android.view.WindowInsets.Type.displayCutout())
                val ime = insets.getInsets(android.view.WindowInsets.Type.ime()).bottom
                root.setPadding(safe.left, 0, safe.right, 0)
                val next = "${safe.top},${safe.bottom},$ime"
                if (edgeInfo != next) {
                    edgeInfo = next
                    sendInsets()
                }
                android.view.WindowInsets.CONSUMED
            }
        } else {
            root.fitsSystemWindows = true
        }
        setContentView(root)
        root.requestApplyInsets()
        web.loadUrl("https://appassets.androidplatform.net/index.html")
        val prefs = getSharedPreferences("notification_prefs", MODE_PRIVATE)
        if (android.os.Build.VERSION.SDK_INT >= 33 && !prefs.getBoolean("asked", false)) {
            prefs.edit().putBoolean("asked", true).apply()
            if (checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED) {
                requestPermissions(arrayOf(android.Manifest.permission.POST_NOTIFICATIONS), 301)
            }
        }
    }
    private fun write(s: Socket, msg: String) { synchronized(s) { s.getOutputStream().apply { write((msg+"\n").toByteArray(Charsets.UTF_8)); flush() } } }
    private fun read(s: Socket, id: String, input: BufferedReader) {
        try { while(active) { val line = input.readLine() ?: break; emit("message",line,id) } }
        finally { peers.remove(id,s); pending.entries.removeIf { it.value == id }; runCatching { s.close() }; emit("closed","",id) }
    }
    private fun discoverHost(): InetAddress {
        val interfaces = NetworkInterface.getNetworkInterfaces().toList().filter { it.isUp && !it.isLoopback }
        val addresses = interfaces.flatMap { it.interfaceAddresses }.filter { it.address is Inet4Address && it.broadcast != null }
        val executor = Executors.newFixedThreadPool(maxOf(1, addresses.size))
        val sockets = java.util.concurrent.CopyOnWriteArrayList<DatagramSocket>()
        val result = java.util.concurrent.ExecutorCompletionService<InetAddress?>(executor)
        try {
            for (a in addresses) result.submit(java.util.concurrent.Callable<InetAddress?> {
                try {
                    DatagramSocket(InetSocketAddress(a.address, 0)).use { d ->
                        sockets.add(d); d.broadcast = true; d.soTimeout = 700
                        val b = "IMPOSTER_DISCOVER".toByteArray()
                        repeat(8) {
                            for (target in listOf(a.broadcast, InetAddress.getByName("255.255.255.255"))) {
                                runCatching { d.send(DatagramPacket(b,b.size,target,37841)) }
                            }
                            try {
                                val packet = DatagramPacket(ByteArray(128),128); d.receive(packet)
                                if (String(packet.data,0,packet.length) == "IMPOSTER_HOST") return@Callable packet.address
                            } catch (_: SocketTimeoutException) {}
                        }
                    }
                } catch (_: Exception) {}
                null
            })
            repeat(addresses.size) {
                val found = result.poll(7, java.util.concurrent.TimeUnit.SECONDS)?.get()
                if (found != null) return found
            }
            throw IOException("UDP: хост не найден. Интерфейсы: " + addresses.joinToString { it.address.hostAddress ?: "?" } + ". Попробуйте IP хоста.")
        } finally { sockets.forEach { it.close() }; executor.shutdownNow() }
    }
    private val updater by lazy {
        AppUpdater(this, pool) { state, percent ->
            runOnUiThread {
                if (active) web.evaluateJavascript("window.updateEvent?.('$state',$percent)", null)
            }
        }
    }
    @Deprecated("Compatibility with API 26")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: android.content.Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == 6906) {
            val uri = data?.data?.takeIf { resultCode == RESULT_OK && it.scheme == "content" && it.authority != packageName + ".updates" }
            upload?.onReceiveValue(uri?.let { arrayOf(it) })
            upload = null
        }
        if (requestCode == AppUpdater.SETTINGS) updater.resumeInstall()
    }
    private fun sessionKey(): java.security.Key {
        val store = java.security.KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        store.getKey("case5", null)?.let { return it }
        val generator = javax.crypto.KeyGenerator.getInstance("AES", "AndroidKeyStore")
        generator.init(android.security.keystore.KeyGenParameterSpec.Builder("case5",
            android.security.keystore.KeyProperties.PURPOSE_ENCRYPT or android.security.keystore.KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(android.security.keystore.KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(android.security.keystore.KeyProperties.ENCRYPTION_PADDING_NONE).build())
        return generator.generateKey()
    }
    private val loginResult = java.util.concurrent.atomic.AtomicReference("")
    private fun acceptOAuth(incoming: android.content.Intent) {
        if (incoming.action != android.content.Intent.ACTION_VIEW) return
        val uri = incoming.data ?: return
        if (uri.scheme != packageName || uri.authority != "oauth") return
        val path = uri.encodedPath ?: return
        if (!Regex("/[a-f0-9]{64}/[a-f0-9]{64}").matches(path)) return
        loginResult.set(path.drop(1))
        incoming.data = null
    }
    override fun onNewIntent(incoming: android.content.Intent) {
        super.onNewIntent(incoming)
        acceptOAuth(incoming)
        if (::web.isInitialized) web.evaluateJavascript("window.dispatchEvent(new Event('oauth-ready'))", null)
    }
    inner class Bridge {
        @JavascriptInterface fun oauth(op: String, state: String): String {
            if (op == "take") return loginResult.getAndSet("")
            if (op == "cancel") loginResult.set("")
            if (op == "begin") return packageName
            if (op != "open" || !Regex("[a-f0-9]{64}").matches(state)) return ""
            val url = "https://imposter-server-v2.imposter-64a7ce48.workers.dev/api/v5/open?state=" + state
            runOnUiThread {
                runCatching { startActivity(android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse(url))) }
            }
            return "ok"
        }
        @JavascriptInterface fun readIdentity(): String = runCatching {
            val data = android.util.AtomicFile(java.io.File(noBackupFilesDir,"session5")).readFully()
            val cipher = javax.crypto.Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(javax.crypto.Cipher.DECRYPT_MODE, sessionKey(), javax.crypto.spec.GCMParameterSpec(128,data,0,12))
            String(cipher.doFinal(data,12,data.size-12), Charsets.UTF_8)
        }.getOrDefault("")
        @JavascriptInterface fun writeIdentity(value: String): Boolean = runCatching {
            val file = java.io.File(noBackupFilesDir,"session5")
            val store = android.util.AtomicFile(file)
            if (value.isEmpty()) { store.delete(); return !file.exists() }
            require(value.matches(Regex("[a-f0-9]{64}")))
            val cipher = javax.crypto.Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(javax.crypto.Cipher.ENCRYPT_MODE,sessionKey())
            val bytes = cipher.iv + cipher.doFinal(value.toByteArray(Charsets.UTF_8))
            val output = store.startWrite()
            try { output.write(bytes); store.finishWrite(output) }
            catch (error: Exception) { store.failWrite(output); throw error }
            check(store.readFully().contentEquals(bytes))
            true
        }.getOrDefault(false)

        @JavascriptInterface fun barStyle(darkIcons: Boolean) {
            if (android.os.Build.VERSION.SDK_INT >= 30) runOnUiThread {
                if (active) {
                    val flags = android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS or
                        android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
                    window.insetsController?.setSystemBarsAppearance(if (darkIcons) flags else 0, flags)
                }
            }
        }
        @JavascriptInterface fun haptic() {
            runOnUiThread {
                if (active && web.hasWindowFocus()) web.performHapticFeedback(android.view.HapticFeedbackConstants.VIRTUAL_KEY)
            }
        }

        @JavascriptInterface fun downloadApk(version: String, digest: String, bytes: Int, modern: Boolean) {
            runOnUiThread { if (active) updater.start(version, digest, bytes, modern) }
        }
        @JavascriptInterface fun version(): String = packageManager.getPackageInfo(packageName, 0).versionName ?: "unknown"
        @JavascriptInterface fun round(raw: String): String = synchronized(this@MainActivity) {
            try {
                if (!com.chaquo.python.Python.isStarted()) com.chaquo.python.Python.start(com.chaquo.python.android.AndroidPlatform(this@MainActivity))
                com.chaquo.python.Python.getInstance().getModule("round_engine").callAttr("request", raw).toString()
            } catch (e: Exception) { "{\"ok\":false,\"error\":\"Python backend unavailable\"}" }
        }

        @JavascriptInterface fun stop() { runCatching { server?.close() }; runCatching { udp?.close() }; peers.values.forEach { runCatching { it.close() } }; peers.clear(); pending.clear() }

        @JavascriptInterface fun secure(on: Boolean) { runOnUiThread { if(on) window.addFlags(WindowManager.LayoutParams.FLAG_SECURE) else window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE) } }
        @JavascriptInterface fun copyLog(text: String): Boolean {
            return runCatching {
                val clipboard = getSystemService(android.content.Context.CLIPBOARD_SERVICE) as android.content.ClipboardManager
                clipboard.setPrimaryClip(android.content.ClipData.newPlainText("Imposter log", text))
                true
            }.getOrDefault(false)
        }
        @JavascriptInterface fun startHost() { pool.execute {
            try {
                val listener = ServerSocket(37842); server = listener
                val discovery = DatagramSocket(37841); udp = discovery
                pool.execute { try { while(!discovery.isClosed) {
                    val p = DatagramPacket(ByteArray(128),128); discovery.receive(p)
                    if(String(p.data,0,p.length)=="IMPOSTER_DISCOVER") { val b="IMPOSTER_HOST".toByteArray(); discovery.send(DatagramPacket(b,b.size,p.address,p.port)) }
                } } catch(_:Exception) {} }
                emit("hostStarted")
                while(!listener.isClosed) { val s=listener.accept(); pool.execute {
                    val id=seq.incrementAndGet().toString(); peers[id]=s
                    try {
                        s.soTimeout=120000
                        val input=s.getInputStream().bufferedReader(Charsets.UTF_8)
                        if(input.readLine()!="HELLO") throw IOException("Invalid handshake")
                        var code: String
                        do { code=(1000..9999).random().toString() } while(pending.putIfAbsent(code,id)!=null)
                        write(s,"CODE:$code")
                        read(s,id,input)
                    } catch(_:Exception) { peers.remove(id); pending.entries.removeIf { it.value==id }; runCatching { s.close() }; emit("closed","",id) }
                } }
            } catch(e:Exception) { emit("error",e.message?:"Ошибка сервера"); runCatching { server?.close() }; runCatching { udp?.close() } }
        } }
        @JavascriptInterface fun join() = joinAddress("")
        @JavascriptInterface fun joinAddress(manual: String) { pool.execute {
            try {
                val address = if (manual.isNotBlank()) InetAddress.getByName(manual) else discoverHost()
                val s=Socket(); s.connect(InetSocketAddress(address,37842),5000); peers["host"]=s
                s.soTimeout=120000; val input=s.getInputStream().bufferedReader(Charsets.UTF_8)
                write(s,"HELLO"); val code=input.readLine() ?: throw IOException("Нет ответа")
                if(!code.startsWith("CODE:")) throw IOException("Ошибка подключения")
                emit("code",code.substring(5)); if(input.readLine()!="ACCEPT") throw IOException("Заявка не принята")
                s.soTimeout=0; emit("accepted","","host"); read(s,"host",input)
            } catch(e:Exception) { peers.remove("host")?.let { runCatching { it.close() } }; emit("error", "Не удалось подключиться: ${e.message}") }
        } }
        @JavascriptInterface fun accept(code:String) { pool.execute {
            val id=pending.remove(code); val s=id?.let { peers[it] }
            if(id==null || s==null) { emit("error","Код не найден или истёк"); return@execute }
            try { s.soTimeout=0; emit("hostPeer","",id); write(s,"ACCEPT") } catch(e:Exception) { emit("error","Игрок отключился") }
        } }
        @JavascriptInterface fun send(id:String,msg:String) { val s=peers[id]?:return; outgoing.execute { try { write(s,msg) } catch(_:Exception) { runCatching { s.close() } } } }
    }
    override fun onDestroy() { active=false; runCatching { server?.close() }; runCatching { udp?.close() }; peers.values.forEach { runCatching { it.close() } }; pool.shutdownNow(); outgoing.shutdownNow(); web.destroy(); super.onDestroy() }
}

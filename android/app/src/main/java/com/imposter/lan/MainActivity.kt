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
    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        web = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            webChromeClient = WebChromeClient()
            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                    val uri = request.url
                    if (uri.scheme == "https" && uri.host in listOf("github.com", "t.me")) {
                        runCatching { startActivity(android.content.Intent(android.content.Intent.ACTION_VIEW, uri)) }
                    }
                    return true
                }
            }
            addJavascriptInterface(Bridge(), "NativeLAN")
        }
        setContentView(web)
        web.loadUrl("file:///android_asset/index.html")
    }
    private fun write(s: Socket, msg: String) { synchronized(s) { s.getOutputStream().apply { write((msg+"\n").toByteArray(Charsets.UTF_8)); flush() } } }
    private fun read(s: Socket, id: String, input: BufferedReader) {
        try { while(active) { val line = input.readLine() ?: break; emit("message",line,id) } }
        finally { peers.remove(id,s); pending.entries.removeIf { it.value == id }; runCatching { s.close() }; emit("closed","",id) }
    }
    inner class Bridge {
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
        @JavascriptInterface fun join() { pool.execute {
            try {
                val address = DatagramSocket().use { d ->
                    d.broadcast=true; d.soTimeout=5000
                    val b="IMPOSTER_DISCOVER".toByteArray()
                    val targets=mutableSetOf(InetAddress.getByName("255.255.255.255"))
                    NetworkInterface.getNetworkInterfaces().toList().forEach { n -> n.interfaceAddresses.forEach { a -> a.broadcast?.let { targets.add(it) } } }
                    targets.forEach { runCatching { d.send(DatagramPacket(b,b.size,it,37841)) } }
                    val p=DatagramPacket(ByteArray(128),128); d.receive(p)
                    if(String(p.data,0,p.length)!="IMPOSTER_HOST") throw IOException("Хост не найден")
                    p.address
                }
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

package com.imposter.lan

import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.Settings
import androidx.core.content.FileProvider
import java.io.File
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.ExecutorService
import javax.net.ssl.HttpsURLConnection

class AppUpdater(
    private val activity: Activity,
    private val executor: ExecutorService,
    private val report: (String, Int) -> Unit
) {
    companion object { const val SETTINGS = 762 }
    private var busy = false
    private var pending: File? = null

    fun start(version: String, digest: String, bytes: Int, modern: Boolean) {
        if (busy) return
        if (!Regex("""\d{1,9}\.\d{1,9}\.\d{1,9}(-(alpha|beta|rc)\.\d{1,9})?""").matches(version)
            || !Regex("[a-f0-9]{64}").matches(digest) || bytes !in 1..536870912) {
            report("error", 0)
            return
        }
        busy = true
        executor.execute {
            val dir = File(activity.cacheDir, "updates")
            val apk = File(dir, "Imposter-$version.apk")
            var stage = "network"
            try {
                dir.mkdirs()
                dir.listFiles()?.filter { it.isFile && it != apk }?.forEach { it.delete() }
                val filename = if (modern) "Bunkro-Android.apk" else "Imposter-Android.apk"
                val origin = URL("https://github.com/Slavashirinyan/imposter-game/releases/download/v$version/$filename")
                val hash = MessageDigest.getInstance("SHA-256")
                val connection = open(origin, 0)
                try {
                    connection.inputStream.buffered().use { input ->
                        apk.outputStream().buffered().use { out ->
                            val buffer = ByteArray(65536)
                            var total = 0
                            var last = -1
                            while (true) {
                                val n = input.read(buffer)
                                if (n < 0) break
                                total += n
                                require(total <= bytes && !Thread.currentThread().isInterrupted)
                                hash.update(buffer, 0, n)
                                out.write(buffer, 0, n)
                                val percent = (100L * total / bytes).toInt()
                                if (percent != last) {
                                    report("progress", percent)
                                    last = percent
                                }
                            }
                            require(total == bytes)
                        }
                    }
                } finally { connection.disconnect() }
                stage = "digest"
                require(hash.digest().joinToString("") { "%02x".format(it) } == digest)
                stage = "package"
                verify(apk, version)
                activity.runOnUiThread {
                    if (!activity.isDestroyed && !activity.isFinishing) {
                        pending = apk
                        install(true)
                    }
                }
            } catch (e: Exception) {
                if (e is IllegalArgumentException && e.message in listOf("signature", "build")) stage = e.message ?: stage
                apk.delete()
                activity.runOnUiThread { finish(stage) }
            }
        }
    }

    private fun open(url: URL, redirects: Int): HttpsURLConnection {
        require(redirects <= 3 && url.protocol == "https" && url.userInfo == null &&
            url.port in listOf(-1, 443) &&
            url.host in listOf("github.com", "release-assets.githubusercontent.com", "objects.githubusercontent.com"))
        val c = url.openConnection() as HttpsURLConnection
        c.instanceFollowRedirects = false
        c.connectTimeout = 15000
        c.readTimeout = 30000
        c.setRequestProperty("Accept-Encoding", "identity")
        try {
            if (c.responseCode == 200) return c
            require(c.responseCode in listOf(301, 302, 303, 307, 308))
            val next = URL(url, requireNotNull(c.getHeaderField("Location")))
            c.disconnect()
            return open(next, redirects + 1)
        } catch (e: Exception) {
            c.disconnect()
            throw e
        }
    }

    @Suppress("DEPRECATION")
    private fun verify(apk: File, version: String) {
        val pm = activity.packageManager
        val flags = PackageManager.GET_SIGNATURES
        val installed = pm.getPackageInfo(activity.packageName, flags)
        val next = requireNotNull(pm.getPackageArchiveInfo(apk.path, flags))
        require(next.packageName == activity.packageName && next.versionName == version)
        require(next.versionCode > installed.versionCode) { "build" }
        val current = requireNotNull(installed.signatures).toSet()
        require(current.isNotEmpty() && current == next.signatures?.toSet()) { "signature" }
    }

    fun resumeInstall() { if (pending != null) install(false) }

    @Suppress("DEPRECATION")
    private fun install(ask: Boolean) {
        try {
            if (!activity.packageManager.canRequestPackageInstalls()) {
                if (!ask) return finish("denied")
                report("permission", 100)
                activity.startActivityForResult(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + activity.packageName)), SETTINGS)
                return
            }
            val uri = FileProvider.getUriForFile(activity, activity.packageName + ".updates", requireNotNull(pending))
            activity.startActivity(Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, "application/vnd.android.package-archive")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            })
            finish("opened")
        } catch (_: Exception) { finish("installer") }
    }

    private fun finish(state: String) {
        pending = null
        busy = false
        report(state, 0)
    }
}

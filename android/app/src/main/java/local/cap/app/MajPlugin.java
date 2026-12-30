package local.cap.app;

import android.app.NotificationManager;
import android.content.Intent;
import android.net.Uri;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import androidx.work.Constraints;
import androidx.work.Data;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.concurrent.TimeUnit;

/** Télécharge la nouvelle version depuis GitHub, vérifie son empreinte, puis ouvre l'installation d'Android. */
@CapacitorPlugin(name = "Maj")
public class MajPlugin extends Plugin {

    /** Recherche régulière par Android, même appli fermée. La notification s'efface : le bandeau prend le relais. */
    @PluginMethod
    public void surveiller(PluginCall call) {
        PeriodicWorkRequest recherche = new PeriodicWorkRequest.Builder(MajWorker.class, 4, TimeUnit.HOURS)
            .setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .setInputData(new Data.Builder().putString("adresse", call.getString("adresse")).build())
            .build();
        WorkManager.getInstance(getContext()).enqueueUniquePeriodicWork("recherche-maj", ExistingPeriodicWorkPolicy.UPDATE, recherche);
        getContext().getSystemService(NotificationManager.class).cancel(MajWorker.NOTIFICATION);
        call.resolve();
    }

    @PluginMethod
    public void installer(PluginCall call) {
        String url = call.getString("url", ""), attendu = call.getString("sha256", "");
        if (!url.startsWith("https://github.com/") || attendu.length() != 64) {
            call.reject("Adresse refusée");
            return;
        }
        JSObject r = new JSObject();
        if (!getContext().getPackageManager().canRequestPackageInstalls()) {
            getContext().startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName())).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            r.put("autorisation", true);
            call.resolve(r);
            return;
        }
        new Thread(() -> {
            try {
                File f = new File(getContext().getCacheDir(), "maj.apk");
                HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
                c.setConnectTimeout(10000);
                c.setReadTimeout(60000);
                if (c.getResponseCode() != 200) throw new Exception("GitHub a répondu " + c.getResponseCode());
                long total = c.getContentLengthLong(), fait = 0;
                int vu = -1, n;
                MessageDigest h = MessageDigest.getInstance("SHA-256");
                byte[] b = new byte[65536];
                try (InputStream in = c.getInputStream(); FileOutputStream out = new FileOutputStream(f)) {
                    while ((n = in.read(b)) > 0) {
                        out.write(b, 0, n);
                        h.update(b, 0, n);
                        fait += n;
                        int pc = total > 0 ? (int) (fait * 100 / total) : 0;
                        if (pc != vu) {
                            vu = pc;
                            notifyListeners("part", new JSObject().put("part", pc / 100.0));
                        }
                    }
                }
                StringBuilder s = new StringBuilder();
                for (byte x : h.digest()) s.append(String.format("%02x", x));
                if (!s.toString().equalsIgnoreCase(attendu)) throw new Exception("Le fichier téléchargé est abîmé. Réessaie.");
                Uri u = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
                getContext().startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(u, "application/vnd.android.package-archive").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK));
                r.put("autorisation", false);
                call.resolve(r);
            } catch (Exception e) {
                call.reject(e.getMessage());
            }
        }).start();
    }
}

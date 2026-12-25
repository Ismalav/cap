package local.cap.app;

import android.content.Context;
import androidx.annotation.NonNull;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.io.File;
import java.io.IOException;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import org.json.JSONObject;

/** Envoie le paquet préparé par l'appli. Le relais ignore les doublons : renvoyer deux fois est sans effet. */
public class EnvoiWorker extends Worker {
    public EnvoiWorker(@NonNull Context c, @NonNull WorkerParameters p) {
        super(c, p);
    }

    @NonNull
    @Override
    public Result doWork() {
        File f = EnvoiPlugin.fichier(getApplicationContext());
        if (!f.exists()) return Result.success();
        HttpURLConnection h = null;
        try {
            JSONObject o = new JSONObject(new String(Files.readAllBytes(f.toPath()), StandardCharsets.UTF_8));
            byte[] corps = o.getString("corps").getBytes(StandardCharsets.UTF_8);
            h = (HttpURLConnection) new URL(o.getString("url")).openConnection();
            h.setConnectTimeout(20000);
            h.setReadTimeout(20000);
            h.setRequestMethod("POST");
            h.setDoOutput(true);
            h.setFixedLengthStreamingMode(corps.length);
            h.setRequestProperty("Content-Type", "application/json");
            h.setRequestProperty("Authorization", "Bearer " + o.getString("jeton"));
            try (OutputStream s = h.getOutputStream()) {
                s.write(corps);
            }
            int code = h.getResponseCode();
            if (code == 200) return Result.success();
            return code >= 500 || code == 429 ? Result.retry() : Result.failure();
        } catch (IOException e) {
            return Result.retry();
        } catch (Exception e) {
            return Result.failure();
        } finally {
            if (h != null) h.disconnect();
        }
    }
}

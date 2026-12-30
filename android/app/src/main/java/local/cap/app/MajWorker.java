package local.cap.app;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import org.json.JSONArray;
import org.json.JSONObject;

/** Cherche une nouvelle version quand Cap est fermé et prévient une seule fois pour chacune. */
public class MajWorker extends Worker {
    static final int NOTIFICATION = 2000000001; // au-delà des numéros donnés aux rappels
    private static final String CANAL = "mises-a-jour";

    public MajWorker(@NonNull Context contexte, @NonNull WorkerParameters parametres) {
        super(contexte, parametres);
    }

    @NonNull
    @Override
    public Result doWork() {
        // Appli à l'écran : le bandeau s'en charge.
        if (MainActivity.visible || !notificationsPermises()) return Result.success();
        try {
            JSONObject publication = lirePublication();
            String version = publication.getString("tag_name").replaceFirst("^v", "");
            Context contexte = getApplicationContext();
            String installee = contexte.getPackageManager().getPackageInfo(contexte.getPackageName(), 0).versionName;
            SharedPreferences memoire = contexte.getSharedPreferences("maj", Context.MODE_PRIVATE);
            boolean dejaDit = version.equals(memoire.getString("annoncee", ""));
            if (dejaDit || !contientApk(publication) || !plusRecente(version, installee)) return Result.success();
            prevenir(version, publication.optString("body"));
            memoire.edit().putString("annoncee", version).apply();
        } catch (Exception e) {
            // Hors ligne ou GitHub indisponible : le prochain passage réessaiera.
        }
        return Result.success();
    }

    private boolean notificationsPermises() {
        return android.os.Build.VERSION.SDK_INT < 33
            || ContextCompat.checkSelfPermission(getApplicationContext(), Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
    }

    private JSONObject lirePublication() throws Exception {
        HttpURLConnection connexion = (HttpURLConnection) new URL(getInputData().getString("adresse")).openConnection();
        connexion.setConnectTimeout(20000);
        connexion.setReadTimeout(20000);
        connexion.setRequestProperty("User-Agent", "Cap"); // celui d'Android donnerait le modèle du téléphone
        try (InputStream entree = connexion.getInputStream()) {
            ByteArrayOutputStream texte = new ByteArrayOutputStream();
            byte[] bloc = new byte[8192];
            for (int lus; (lus = entree.read(bloc)) > 0; ) texte.write(bloc, 0, lus);
            return new JSONObject(new String(texte.toByteArray(), StandardCharsets.UTF_8));
        } finally {
            connexion.disconnect();
        }
    }

    private static boolean contientApk(JSONObject publication) throws Exception {
        JSONArray fichiers = publication.getJSONArray("assets");
        for (int i = 0; i < fichiers.length(); i++) if (fichiers.getJSONObject(i).getString("name").endsWith(".apk")) return true;
        return false;
    }

    static boolean plusRecente(String version, String installee) {
        String[] a = version.split("\\."), b = installee.split("\\.");
        for (int i = 0; i < 3; i++) {
            int ecart = Integer.parseInt(a[i]) - Integer.parseInt(b[i]);
            if (ecart != 0) return ecart > 0;
        }
        return false;
    }

    private void prevenir(String version, String notes) {
        Context contexte = getApplicationContext();
        NotificationManager gestionnaire = contexte.getSystemService(NotificationManager.class);
        gestionnaire.createNotificationChannel(new NotificationChannel(CANAL, "Mises à jour", NotificationManager.IMPORTANCE_DEFAULT));
        Intent ouvrir = new Intent(contexte, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        gestionnaire.notify(NOTIFICATION, new NotificationCompat.Builder(contexte, CANAL)
            .setSmallIcon(R.drawable.ic_stat_cap)
            .setContentTitle("Cap " + version + " est disponible")
            .setContentText(notes)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(notes))
            .setContentIntent(PendingIntent.getActivity(contexte, 0, ouvrir, PendingIntent.FLAG_IMMUTABLE))
            .setAutoCancel(true)
            .build());
    }
}

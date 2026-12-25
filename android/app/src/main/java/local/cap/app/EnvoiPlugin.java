package local.cap.app;

import androidx.work.Constraints;
import androidx.work.ExistingWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.WorkManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.util.concurrent.TimeUnit;

/** Confie à Android l'envoi des changements (déjà chiffrés) dès que le réseau revient, même appli fermée. */
@CapacitorPlugin(name = "Envoi")
public class EnvoiPlugin extends Plugin {
    static final String TRAVAIL = "envoi-relais";

    static File fichier(android.content.Context c) {
        return new File(c.getNoBackupFilesDir(), "envoi.json");
    }

    @PluginMethod
    public void programmer(PluginCall call) {
        try {
            JSObject o = new JSObject();
            o.put("url", call.getString("url"));
            o.put("jeton", call.getString("jeton"));
            o.put("corps", call.getString("corps"));
            File f = fichier(getContext());
            File tmp = new File(f.getPath() + ".tmp");
            Files.write(tmp.toPath(), o.toString().getBytes(StandardCharsets.UTF_8));
            Files.move(tmp.toPath(), f.toPath(), StandardCopyOption.REPLACE_EXISTING);
            OneTimeWorkRequest r = new OneTimeWorkRequest.Builder(EnvoiWorker.class)
                .setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
                .setInitialDelay(15, TimeUnit.SECONDS)
                .build();
            WorkManager.getInstance(getContext()).enqueueUniqueWork(TRAVAIL, ExistingWorkPolicy.REPLACE, r);
            call.resolve();
        } catch (Exception e) {
            call.reject("Envoi impossible à programmer", e);
        }
    }

    @PluginMethod
    public void annuler(PluginCall call) {
        WorkManager.getInstance(getContext()).cancelUniqueWork(TRAVAIL);
        fichier(getContext()).delete();
        call.resolve();
    }
}

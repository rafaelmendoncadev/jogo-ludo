package br.com.techzone.jogoludo;

import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteStatement;
import android.util.Base64;
import android.util.Log;
import android.webkit.JavascriptInterface;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Arrays;
import java.util.Comparator;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;

public class LudoSqliteBridge {
    private static final String DB_NAME = "ludo.sqlite";
    private static final byte[] SQLITE_HEADER = "SQLite format 3\0".getBytes(StandardCharsets.US_ASCII);

    private final Context context;
    private final File dbFile;
    private final File backupsDir;
    private SQLiteDatabase database;

    public LudoSqliteBridge(Context context) {
        this.context = context.getApplicationContext();
        this.dbFile = this.context.getDatabasePath(DB_NAME);
        File dbParent = this.dbFile.getParentFile();
        if (dbParent != null && !dbParent.exists()) {
            dbParent.mkdirs();
        }
        this.backupsDir = new File(this.context.getFilesDir(), "backups");
        if (!this.backupsDir.exists()) {
            this.backupsDir.mkdirs();
        }
        openDatabase();
    }

    private synchronized void openDatabase() {
        if (database != null && database.isOpen()) {
            return;
        }
        database = SQLiteDatabase.openOrCreateDatabase(dbFile, null);
        database.execSQL("PRAGMA foreign_keys = ON;");
        try (Cursor c = database.rawQuery("PRAGMA journal_mode = WAL;", null)) {
            c.moveToFirst();
        }
        Log.i("LudoSqlite", "Database opened at " + dbFile.getAbsolutePath());
    }

    public synchronized void close() {
        if (database != null && database.isOpen()) {
            try (Cursor c = database.rawQuery("PRAGMA wal_checkpoint(TRUNCATE);", null)) {
                c.moveToFirst();
            } catch (Exception ignored) {
            }
            database.close();
            database = null;
        }
    }

    private String okEnvelope(Object data) {
        try {
            JSONObject obj = new JSONObject();
            obj.put("ok", true);
            obj.put("data", data);
            return obj.toString();
        } catch (JSONException e) {
            return errorEnvelope(e.getMessage());
        }
    }

    private String okRowsEnvelope(JSONArray rows) {
        try {
            JSONObject obj = new JSONObject();
            obj.put("ok", true);
            obj.put("rows", rows);
            return obj.toString();
        } catch (JSONException e) {
            return errorEnvelope(e.getMessage());
        }
    }

    private String errorEnvelope(String message) {
        try {
            JSONObject obj = new JSONObject();
            obj.put("ok", false);
            obj.put("error", message == null ? "Erro desconhecido no SQLite" : message);
            return obj.toString();
        } catch (JSONException e) {
            return "{\"ok\":false,\"error\":\"JSON serialization error\"}";
        }
    }

    private String[] toSelectionArgs(JSONArray params) throws JSONException {
        if (params == null || params.length() == 0) {
            return new String[0];
        }
        String[] args = new String[params.length()];
        for (int i = 0; i < params.length(); i++) {
            if (params.isNull(i)) {
                args[i] = null;
            } else {
                Object val = params.get(i);
                if (val instanceof Boolean) {
                    args[i] = ((Boolean) val) ? "1" : "0";
                } else {
                    args[i] = String.valueOf(val);
                }
            }
        }
        return args;
    }

    private void bindParams(SQLiteStatement stmt, JSONArray params) throws JSONException {
        if (params == null) return;
        for (int i = 0; i < params.length(); i++) {
            int bindIdx = i + 1;
            if (params.isNull(i)) {
                stmt.bindNull(bindIdx);
            } else {
                Object val = params.get(i);
                if (val instanceof Integer || val instanceof Long) {
                    stmt.bindLong(bindIdx, ((Number) val).longValue());
                } else if (val instanceof Float || val instanceof Double) {
                    stmt.bindDouble(bindIdx, ((Number) val).doubleValue());
                } else if (val instanceof Boolean) {
                    stmt.bindLong(bindIdx, ((Boolean) val) ? 1L : 0L);
                } else {
                    stmt.bindString(bindIdx, String.valueOf(val));
                }
            }
        }
    }

    private void executeSingleStatement(String sql, JSONArray params) throws JSONException {
        if (params == null || params.length() == 0) {
            database.execSQL(sql);
            return;
        }
        try (SQLiteStatement stmt = database.compileStatement(sql)) {
            bindParams(stmt, params);
            stmt.execute();
        }
    }

    @JavascriptInterface
    public synchronized String query(String sql, String paramsJson) {
        try {
            openDatabase();
            JSONArray params = new JSONArray(paramsJson == null ? "[]" : paramsJson);
            String[] args = toSelectionArgs(params);
            JSONArray rows = new JSONArray();
            try (Cursor cursor = database.rawQuery(sql, args)) {
                String[] colNames = cursor.getColumnNames();
                while (cursor.moveToNext()) {
                    JSONObject row = new JSONObject();
                    for (int i = 0; i < colNames.length; i++) {
                        int type = cursor.getType(i);
                        switch (type) {
                            case Cursor.FIELD_TYPE_NULL:
                                row.put(colNames[i], JSONObject.NULL);
                                break;
                            case Cursor.FIELD_TYPE_INTEGER:
                                row.put(colNames[i], cursor.getLong(i));
                                break;
                            case Cursor.FIELD_TYPE_FLOAT:
                                row.put(colNames[i], cursor.getDouble(i));
                                break;
                            case Cursor.FIELD_TYPE_BLOB:
                                row.put(colNames[i], Base64.encodeToString(cursor.getBlob(i), Base64.NO_WRAP));
                                break;
                            default:
                                row.put(colNames[i], cursor.getString(i));
                                break;
                        }
                    }
                    rows.put(row);
                }
            }
            return okRowsEnvelope(rows);
        } catch (Exception e) {
            return errorEnvelope(e.getMessage());
        }
    }

    @JavascriptInterface
    public synchronized String exec(String sql, String paramsJson) {
        try {
            openDatabase();
            JSONArray params = new JSONArray(paramsJson == null ? "[]" : paramsJson);
            executeSingleStatement(sql, params);
            JSONObject data = new JSONObject();
            data.put("changes", 1);
            return okEnvelope(data);
        } catch (Exception e) {
            return errorEnvelope(e.getMessage());
        }
    }

    @JavascriptInterface
    public synchronized String runTransaction(String operationsJson) {
        try {
            openDatabase();
            JSONArray ops = new JSONArray(operationsJson == null ? "[]" : operationsJson);
            database.beginTransaction();
            try {
                for (int i = 0; i < ops.length(); i++) {
                    JSONObject op = ops.getJSONObject(i);
                    String sql = op.getString("sql");
                    JSONArray params = op.optJSONArray("params");
                    executeSingleStatement(sql, params);
                }
                database.setTransactionSuccessful();
            } finally {
                database.endTransaction();
            }
            return okEnvelope(true);
        } catch (Exception e) {
            return errorEnvelope(e.getMessage());
        }
    }

    @JavascriptInterface
    public String getDbPath() {
        return dbFile.getAbsolutePath();
    }

    private String isoTimestamp(long epochMillis) {
        SimpleDateFormat sdf = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US);
        sdf.setTimeZone(TimeZone.getTimeZone("UTC"));
        return sdf.format(new Date(epochMillis));
    }

    private String fileStamp() {
        SimpleDateFormat sdf = new SimpleDateFormat("yyyy-MM-dd'T'HH-mm-ss-SSS'Z'", Locale.US);
        sdf.setTimeZone(TimeZone.getTimeZone("UTC"));
        return sdf.format(new Date());
    }

    private void copyFile(File src, File dst) throws IOException {
        try (FileInputStream in = new FileInputStream(src);
             FileOutputStream out = new FileOutputStream(dst)) {
            byte[] buf = new byte[8192];
            int len;
            while ((len = in.read(buf)) != -1) {
                out.write(buf, 0, len);
            }
            out.flush();
        }
    }

    private JSONObject backupInfoJson(File file) throws JSONException {
        JSONObject info = new JSONObject();
        info.put("filename", file.getName());
        info.put("path", file.getAbsolutePath());
        info.put("sizeBytes", file.length());
        info.put("createdAt", isoTimestamp(file.lastModified()));
        return info;
    }

    @JavascriptInterface
    public synchronized String createBackup() {
        try {
            openDatabase();
            try (Cursor c = database.rawQuery("PRAGMA wal_checkpoint(TRUNCATE);", null)) {
                c.moveToFirst();
            }
            String filename = "ludo-backup-" + fileStamp() + ".sqlite";
            File target = new File(backupsDir, filename);
            copyFile(dbFile, target);
            return okEnvelope(backupInfoJson(target));
        } catch (Exception e) {
            return errorEnvelope("Falha ao criar backup: " + e.getMessage());
        }
    }

    @JavascriptInterface
    public synchronized String listBackups() {
        try {
            File[] files = backupsDir.listFiles((dir, name) -> name.endsWith(".sqlite"));
            JSONArray list = new JSONArray();
            if (files != null) {
                Arrays.sort(files, Comparator.comparingLong(File::lastModified).reversed());
                for (File f : files) {
                    list.put(backupInfoJson(f));
                }
            }
            return okEnvelope(list);
        } catch (Exception e) {
            return errorEnvelope("Falha ao listar backups: " + e.getMessage());
        }
    }

    private void validateSqliteFile(File candidate) throws IOException {
        if (!candidate.exists() || candidate.length() < 100) {
            throw new IOException("Arquivo SQLite inválido ou vazio.");
        }
        byte[] header = new byte[16];
        try (FileInputStream in = new FileInputStream(candidate)) {
            int read = in.read(header);
            if (read < 16 || !Arrays.equals(header, SQLITE_HEADER)) {
                throw new IOException("Cabeçalho SQLite inválido.");
            }
        }
        SQLiteDatabase testDb = SQLiteDatabase.openDatabase(
                candidate.getAbsolutePath(),
                null,
                SQLiteDatabase.OPEN_READONLY
        );
        try {
            String[] required = {"players", "games", "pieces", "settings"};
            for (String table : required) {
                try (Cursor c = testDb.rawQuery(
                        "SELECT name FROM sqlite_master WHERE type='table' AND name=?",
                        new String[]{table})) {
                    if (!c.moveToFirst()) {
                        throw new IOException("Tabela obrigatória ausente no backup: " + table);
                    }
                }
            }
        } finally {
            testDb.close();
        }
    }

    private JSONObject restoreFromValidatedFile(File sourceFile, String restoredFilename)
            throws IOException, JSONException {
        validateSqliteFile(sourceFile);

        File safetyFile = null;
        if (dbFile.exists() && dbFile.length() > 0) {
            safetyFile = new File(backupsDir, "ludo-pre-restore-" + fileStamp() + ".sqlite");
            try (Cursor c = database.rawQuery("PRAGMA wal_checkpoint(TRUNCATE);", null)) {
                c.moveToFirst();
            } catch (Exception ignored) {
            }
            copyFile(dbFile, safetyFile);
        }

        close();
        new File(dbFile.getAbsolutePath() + "-wal").delete();
        new File(dbFile.getAbsolutePath() + "-shm").delete();
        copyFile(sourceFile, dbFile);
        openDatabase();

        JSONObject result = new JSONObject();
        result.put("safetyBackup", safetyFile != null ? backupInfoJson(safetyFile) : JSONObject.NULL);
        result.put("restoredAt", isoTimestamp(System.currentTimeMillis()));
        if (restoredFilename != null) {
            result.put("restoredFilename", restoredFilename);
        }
        return result;
    }

    @JavascriptInterface
    public synchronized String restoreBackup(String filename) {
        try {
            String safeName = new File(filename).getName();
            File source = new File(backupsDir, safeName);
            if (!source.exists()) {
                return errorEnvelope("Arquivo de backup não encontrado: " + safeName);
            }
            return okEnvelope(restoreFromValidatedFile(source, safeName));
        } catch (Exception e) {
            openDatabase();
            return errorEnvelope("Falha ao restaurar backup: " + e.getMessage());
        }
    }

    @JavascriptInterface
    public synchronized String restoreBackupBase64(String base64Data) {
        File tempFile = new File(context.getCacheDir(), "restore-upload-" + System.currentTimeMillis() + ".sqlite");
        try {
            byte[] bytes = Base64.decode(base64Data, Base64.DEFAULT);
            try (FileOutputStream out = new FileOutputStream(tempFile)) {
                out.write(bytes);
                out.flush();
            }
            return okEnvelope(restoreFromValidatedFile(tempFile, null));
        } catch (Exception e) {
            openDatabase();
            return errorEnvelope("Arquivo de backup inválido: " + e.getMessage());
        } finally {
            if (tempFile.exists()) {
                tempFile.delete();
            }
        }
    }

    @JavascriptInterface
    public synchronized String exportBackupBase64(String filename) {
        try {
            openDatabase();
            try (Cursor c = database.rawQuery("PRAGMA wal_checkpoint(TRUNCATE);", null)) {
                c.moveToFirst();
            }
            File source;
            String outName;
            if (filename != null && !filename.trim().isEmpty()) {
                String safeName = new File(filename).getName();
                source = new File(backupsDir, safeName);
                outName = safeName;
            } else {
                source = dbFile;
                outName = "jogo-ludo.sqlite";
            }
            if (!source.exists()) {
                return errorEnvelope("Arquivo não encontrado para exportação.");
            }
            byte[] data;
            try (FileInputStream in = new FileInputStream(source);
                 ByteArrayOutputStream bos = new ByteArrayOutputStream()) {
                byte[] buf = new byte[8192];
                int len;
                while ((len = in.read(buf)) != -1) {
                    bos.write(buf, 0, len);
                }
                data = bos.toByteArray();
            }
            JSONObject result = new JSONObject();
            result.put("filename", outName);
            result.put("base64", Base64.encodeToString(data, Base64.NO_WRAP));
            return okEnvelope(result);
        } catch (Exception e) {
            return errorEnvelope("Falha ao exportar SQLite: " + e.getMessage());
        }
    }
}

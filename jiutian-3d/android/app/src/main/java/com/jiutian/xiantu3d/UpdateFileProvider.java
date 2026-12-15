package com.jiutian.xiantu3d;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.content.res.XmlResourceParser;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;

// 不依赖 AndroidX。仅系统安装器拿到一次性只读授权，路径由打包配置决定，绝不用请求路径拼文件名。
public final class UpdateFileProvider extends ContentProvider {
    static final String MIME = "application/vnd.android.package-archive";
    static Uri uri(Context app) {
        return Uri.parse("content://" + app.getPackageName() + ".updates/release/update.apk");
    }
    static File apk(Context app) throws FileNotFoundException {
        File cache = app.getExternalCacheDir();
        if (cache == null) throw new FileNotFoundException("安装包缓存不可用");
        return new File(cache, "update.apk");
    }

    @Override public boolean onCreate() {
        try (XmlResourceParser xml = getContext().getResources().getXml(R.xml.file_paths)) {
            for (int event = xml.next(); event != XmlResourceParser.END_DOCUMENT; event = xml.next())
                if (event == XmlResourceParser.START_TAG && "external-cache-path".equals(xml.getName()) &&
                        "release".equals(xml.getAttributeValue(null, "name")) &&
                        "update.apk".equals(xml.getAttributeValue(null, "path"))) return true;
        } catch (Exception ignored) {}
        throw new IllegalStateException("安装包只读路径未配置");
    }

    private void check(Uri target) {
        if (!uri(getContext()).equals(target)) throw new SecurityException("未授权的更新文件");
    }
    @Override public String getType(Uri target) { check(target); return MIME; }
    @Override public ParcelFileDescriptor openFile(Uri target, String mode) throws FileNotFoundException {
        check(target);
        if (!"r".equals(mode)) throw new FileNotFoundException("文件只读");
        return ParcelFileDescriptor.open(apk(getContext()), ParcelFileDescriptor.MODE_READ_ONLY);
    }
    @Override public Cursor query(Uri target, String[] columns, String selection, String[] args, String order) {
        check(target);
        if (columns == null) columns = new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE};
        MatrixCursor result = new MatrixCursor(columns);
        try {
            File file = apk(getContext());
            if (file.isFile()) {
                MatrixCursor.RowBuilder row = result.newRow();
                for (String k : columns) {
                    if (OpenableColumns.DISPLAY_NAME.equals(k)) row.add(file.getName());
                    else if (OpenableColumns.SIZE.equals(k)) row.add(file.length());
                    else row.add(null);
                }
            }
        } catch (FileNotFoundException ignored) {}
        return result;
    }
    @Override public Uri insert(Uri uri, ContentValues values) { throw new UnsupportedOperationException(); }
    @Override public int update(Uri uri, ContentValues values, String where, String[] args) { throw new UnsupportedOperationException(); }
    @Override public int delete(Uri uri, String where, String[] args) { throw new UnsupportedOperationException(); }
}

package com.sunrisemarine.app;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.util.Log;
import com.getcapacitor.Plugin;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Opens WhatsApp chats straight in the regular WhatsApp app.
 *
 * Without this, a wa.me link from the website leaves the app for the web browser,
 * which loads a WhatsApp web page and only then hands over to whichever WhatsApp
 * is the phone's default (slow, and often WhatsApp Business).
 *
 * Handles wa.me / api.whatsapp.com links, whatsapp:// links, and the
 * intent://send...#Intent;scheme=whatsapp links the website builds on Android.
 * Order tried: WhatsApp, then WhatsApp Business, then the browser.
 */
@CapacitorPlugin(name = "WhatsAppLinks")
public class WhatsAppPlugin extends Plugin {

    private static final String[] PACKAGES = { "com.whatsapp", "com.whatsapp.w4b" };

    @Override
    public Boolean shouldOverrideLoad(Uri url) {
        String scheme = url.getScheme() == null ? "" : url.getScheme().toLowerCase();
        String host = url.getHost() == null ? "" : url.getHost().toLowerCase();

        String phone, text, fallback;
        if (scheme.equals("intent")) {
            Intent parsed;
            try {
                parsed = Intent.parseUri(url.toString(), Intent.URI_INTENT_SCHEME);
            } catch (Exception e) {
                return null;
            }
            Uri data = parsed.getData();
            if (data == null || !"whatsapp".equalsIgnoreCase(data.getScheme())) return null;
            phone = data.getQueryParameter("phone");
            text = data.getQueryParameter("text");
            fallback = parsed.getStringExtra("browser_fallback_url");
        } else if (scheme.equals("whatsapp")) {
            phone = url.getQueryParameter("phone");
            text = url.getQueryParameter("text");
            fallback = null;
        } else if (host.equals("wa.me") || host.equals("api.whatsapp.com")) {
            phone = host.equals("wa.me") ? url.getPath().replaceAll("\\D", "") : url.getQueryParameter("phone");
            text = url.getQueryParameter("text");
            fallback = url.toString();
        } else {
            return null; // not a WhatsApp link: let Capacitor handle it as usual
        }

        Uri.Builder chat = new Uri.Builder().scheme("whatsapp").authority("send");
        if (phone != null && !phone.isEmpty()) chat.appendQueryParameter("phone", phone);
        if (text != null && !text.isEmpty()) chat.appendQueryParameter("text", text);
        Uri chatUri = chat.build();
        Log.d("WhatsAppLinks", "Opening chat " + phone + " from " + scheme + " link");

        for (String pkg : PACKAGES) {
            try {
                Intent open = new Intent(Intent.ACTION_VIEW, chatUri).setPackage(pkg).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(open);
                Log.d("WhatsAppLinks", "Opened in " + pkg);
                return true;
            } catch (ActivityNotFoundException ignored) {
                // not installed, try the next one
            }
        }
        if (fallback == null) {
            fallback = "https://wa.me/" + (phone == null ? "" : phone) + (text == null ? "" : "?text=" + Uri.encode(text));
        }
        Log.d("WhatsAppLinks", "WhatsApp not installed, opening " + fallback);
        try {
            getContext().startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(fallback)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (ActivityNotFoundException ignored) {
            // nothing on the phone can open it
        }
        return true;
    }
}

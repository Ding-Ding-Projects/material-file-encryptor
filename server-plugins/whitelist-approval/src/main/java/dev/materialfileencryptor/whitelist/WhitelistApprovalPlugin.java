package dev.materialfileencryptor.whitelist;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.bukkit.Bukkit;
import org.bukkit.OfflinePlayer;
import org.bukkit.event.EventHandler;
import org.bukkit.event.EventPriority;
import org.bukkit.event.Listener;
import org.bukkit.event.player.AsyncPlayerPreLoginEvent;
import org.bukkit.plugin.java.JavaPlugin;

/**
 * When the server's whitelist is on and an account that is not on it tries to join, this plugin asks the Material File
 * Encryptor server manager on this computer for a one-time code bound to that account and this server, and shows the
 * code and its expiry in the disconnect message. The message never contains an address or link: the operator shares
 * the approval page separately. Banned players and operators are left to the server's own rules, and the plugin never
 * changes the whitelist itself; the manager does that after the code is redeemed, then reads the list back.
 */
public final class WhitelistApprovalPlugin extends JavaPlugin implements Listener {
    static final String PLAIN = "You are not on this server's whitelist.";
    private static final Pattern CODE = Pattern.compile("\"code\"\\s*:\\s*\"([2-9A-HJ-NP-Z]{3}-[2-9A-HJ-NP-Z]{3})\"");
    private static final Pattern MINUTES = Pattern.compile("\"expiresInMinutes\"\\s*:\\s*(\\d{1,2})");
    private static final Pattern MESSAGE = Pattern.compile("\"message\"\\s*:\\s*\"([^\"\\\\]{1,200})\"");
    private HttpClient http;
    private int port;
    private String serverId;
    private String token;

    @Override
    public void onEnable() {
        saveDefaultConfig();
        port = getConfig().getInt("manager-port", 0);
        serverId = getConfig().getString("server-id", "");
        token = getConfig().getString("token", "");
        if (port < 1024 || port > 65535 || !serverId.matches("[A-Za-z0-9_-]{1,64}") || token.length() < 32) {
            getLogger().warning("Not configured by the server manager; whitelist approval codes are off.");
            return;
        }
        http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(2)).build();
        Bukkit.getPluginManager().registerEvents(this, this);
        getLogger().info("Whitelist approval codes are on for this server.");
    }

    @EventHandler(priority = EventPriority.HIGHEST, ignoreCancelled = true)
    public void onPreLogin(AsyncPlayerPreLoginEvent event) {
        if (event.getLoginResult() != AsyncPlayerPreLoginEvent.Result.ALLOWED || !Bukkit.hasWhitelist() || !Bukkit.getOnlineMode()) return;
        UUID id = event.getUniqueId();
        OfflinePlayer player = Bukkit.getOfflinePlayer(id);
        if (player.isWhitelisted() || player.isOp() || player.isBanned()) return;
        event.disallow(AsyncPlayerPreLoginEvent.Result.KICK_WHITELIST, disconnectMessage(ask(event.getName(), id)));
    }

    /** The manager's answer, or null when it could not be asked. */
    String ask(String name, UUID id) {
        try {
            String body = "{\"serverId\":\"" + serverId + "\",\"name\":\"" + name.replaceAll("[^A-Za-z0-9_]", "") + "\",\"uuid\":\"" + id + "\"}";
            HttpRequest request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/plugin/join"))
                .timeout(Duration.ofSeconds(3)).header("content-type", "application/json").header("authorization", "Bearer " + token)
                .POST(HttpRequest.BodyPublishers.ofString(body)).build();
            HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
            return response.statusCode() == 200 ? response.body() : null;
        } catch (Exception error) {
            getLogger().warning("The server manager did not answer, so no approval code was shown.");
            return null;
        }
    }

    /** Builds the disconnect message. It contains the code and its expiry, and never an address, domain, path or link. */
    static String disconnectMessage(String answer) {
        if (answer == null) return PLAIN;
        Matcher code = CODE.matcher(answer), minutes = MINUTES.matcher(answer), message = MESSAGE.matcher(answer);
        if (code.find() && minutes.find()) {
            int m = Integer.parseInt(minutes.group(1));
            return PLAIN + "\n\nYour approval code: " + code.group(1) + "\nIt works once and expires in " + m + (m == 1 ? " minute." : " minutes.")
                + "\n\nEnter it on the approval page your server operator shared with you, then join again.";
        }
        if (message.find()) return PLAIN + "\n\n" + message.group(1).replaceAll("(?i)(https?://|www\\.|\\S+\\.(com|net|org|uk|io|gg|dev)\\b|/)", "");
        return PLAIN;
    }
}

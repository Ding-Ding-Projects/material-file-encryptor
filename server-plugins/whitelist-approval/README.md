# Whitelist approval server plugin

A small Paper and Purpur plugin that the Material File Encryptor server manager installs when an operator chooses to show approval codes in the whitelist disconnect message.

When the whitelist is on and a verified account that is not on it tries to join, the plugin asks the server manager on `127.0.0.1` for a one-time code bound to that account and server, and shows the code and its expiry in the disconnect message. The message never contains an address or link. Banned players and operators are left to the server's own rules, and the plugin never edits the whitelist itself.

The manager writes `plugins/MaterialWhitelistApproval/config.yml` with the manager port, the server id and a per-server token. Keep that file private.

## Building

The bundled jar is `src/features/server-manager/whitelist/plugin/MaterialWhitelistApproval.jar`, with its build record in `build.json` next to it. To rebuild it you need a JDK (21 or later) and the Paper API jar:

```
node scripts/build-whitelist-plugin.mjs --paper-api <paper-api.jar> --classpath <adventure-api.jar>:<adventure-key.jar>
```

The build uses fixed timestamps, so the same sources and compiler give the same jar. A test fails when the sources change without a rebuild.

# Host a private image registry

Open **File hosting → Registry hosting**. Choose a target, pick an HTTPS port, create a password, and select **Start registry**. Use the username `registry` when the management dashboard asks you to sign in. The password is sent to the password hashing command on standard input. The saved gateway configuration contains only the hash.

| Target | Registry | Dashboard |
| --- | --- | --- |
| This computer | Distribution in a local Docker Compose project | The private LAN address of this computer |
| SSH host | Distribution in Docker Compose on the selected private IPv4 address | The same private host and selected HTTPS port |
| Amazon ECR | A private repository created or reused in the selected AWS CLI profile and region | An authenticated dashboard hosted on this computer with a link to the ECR console |

Docker and Compose must already be available on the dashboard host. SSH uses key authentication and a previously verified host key. ECR uses an already configured AWS CLI identity. A new private repository uses immutable tags and AES-256 encryption. AWS service and storage charges may apply. The dashboard password does not replace AWS identity or ECR registry authentication.

The dashboard is published to a private address only. **Show certificate** opens the location of the instance's public CA certificate after the application has verified the HTTPS endpoint. Compare the fingerprint shown beside the instance before adding the certificate to a client trust store. The application does not change operating-system trust or firewall settings. On a self-hosted target, the standard registry API is available under `/v2/` on the same address. Stopping an instance retains its data volume. The application does not delete ECR repositories.

From a Windows source checkout, `host.bat` opens the terminal setup. Choose `host.bat --detached` to exit after verification or `host.bat --logs` to view and switch the service logs. Leaving the log view keeps the containers running. Automation can send one JSON configuration object via standard input with `--settings-stdin`. Keep the password out of command arguments and saved shell history.

The source tests cover target validation, Compose configuration, password handling and the ECR creation command. Packaging and separate end-to-end verification on local Docker, an SSH host, and AWS are pending. The existing encrypted-backup settings continue to use their supported registry provider.

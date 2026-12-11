$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$port = 49200

$code = @'
using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;

public class FastStaticServer {
    private static readonly object FileLock = new object();
    private static readonly Dictionary<string, string> Mime = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase) {
        { ".html", "text/html; charset=utf-8" },
        { ".css",  "text/css; charset=utf-8" },
        { ".js",   "application/javascript; charset=utf-8" },
        { ".json", "application/json; charset=utf-8" },
        { ".png",  "image/png" },
        { ".jpg",  "image/jpeg" },
        { ".jpeg", "image/jpeg" },
        { ".svg",  "image/svg+xml" },
        { ".ico",  "image/x-icon" }
    };

    public static void Run(string root, int port) {
        TcpListener tcp;
        try {
            tcp = new TcpListener(IPAddress.Loopback, port);
            tcp.Start();
        } catch {
            tcp = new TcpListener(IPAddress.Loopback, 0);
            tcp.Start();
            port = ((IPEndPoint)tcp.LocalEndpoint).Port;
        }
        Console.WriteLine("Kredza Preview Server running at http://localhost:" + port + "/");

        while (true) {
            TcpClient client = tcp.AcceptTcpClient();
            ThreadPool.QueueUserWorkItem(_ => HandleClient(client, root));
        }
    }

    private static void SendJson(NetworkStream stream, int statusCode, string statusText, string json) {
        byte[] body = Encoding.UTF8.GetBytes(json);
        byte[] hdr = Encoding.ASCII.GetBytes(
            "HTTP/1.1 " + statusCode + " " + statusText +
            "\r\nContent-Type: application/json; charset=utf-8" +
            "\r\nContent-Length: " + body.Length +
            "\r\nCache-Control: no-cache" +
            "\r\nConnection: close\r\n\r\n");
        stream.Write(hdr, 0, hdr.Length);
        stream.Write(body, 0, body.Length);
    }

    private static void HandleClient(TcpClient client, string root) {
        try {
            using (client)
            using (NetworkStream stream = client.GetStream()) {
                stream.ReadTimeout = 5000;
                List<byte> headerBytes = new List<byte>();
                int b;
                while ((b = stream.ReadByte()) != -1) {
                    headerBytes.Add((byte)b);
                    int n = headerBytes.Count;
                    if (n >= 4 && headerBytes[n-4] == 13 && headerBytes[n-3] == 10 && headerBytes[n-2] == 13 && headerBytes[n-1] == 10) {
                        break;
                    }
                    if (n > 16384) return;
                }
                if (headerBytes.Count == 0) return;

                string headerText = Encoding.ASCII.GetString(headerBytes.ToArray());
                string[] lines = headerText.Split(new[] { "\r\n" }, StringSplitOptions.None);
                if (lines.Length == 0) return;
                string[] parts = lines[0].Split(' ');
                if (parts.Length < 2) return;

                string method = parts[0].ToUpperInvariant();
                string rawPath = parts[1].Split('?')[0];

                int contentLength = 0;
                foreach (string l in lines) {
                    if (l.StartsWith("Content-Length:", StringComparison.OrdinalIgnoreCase)) {
                        int.TryParse(l.Substring(15).Trim(), out contentLength);
                    }
                }

                string reqBody = "";
                if (contentLength > 0 && contentLength < 1048576) {
                    byte[] buf = new byte[contentLength];
                    int read = 0;
                    while (read < contentLength) {
                        int r = stream.Read(buf, read, contentLength - read);
                        if (r <= 0) break;
                        read += r;
                    }
                    reqBody = Encoding.UTF8.GetString(buf, 0, read);
                }

                if (method == "POST" && rawPath == "/api/save-lead") {
                    string dbFile = Path.Combine(root, "leads-data.json");
                    lock (FileLock) {
                        string existing = File.Exists(dbFile) ? File.ReadAllText(dbFile, Encoding.UTF8).Trim() : "[]";
                        if (!existing.StartsWith("[") || !existing.EndsWith("]")) existing = "[]";
                        string trimmedObj = reqBody.Trim();
                        if (trimmedObj.StartsWith("{") && trimmedObj.EndsWith("}")) {
                            string idMatch = Regex.Match(trimmedObj, "\"applicationId\"\\s*:\\s*\"([^\"]+)\"").Groups[1].Value;
                            string ts = DateTime.UtcNow.ToString("o");
                            string stamped = trimmedObj.Substring(0, trimmedObj.Length - 1) + ",\"savedAtUtc\":\"" + ts + "\"}";
                            if (!string.IsNullOrEmpty(idMatch) && existing.Contains("\"applicationId\":\"" + idMatch + "\"")) {
                                // Replace existing entry with same applicationId
                                string pattern = "\\{[^{}]*\"applicationId\"\\s*:\\s*\"" + Regex.Escape(idMatch) + "\"[^{}]*\\}";
                                existing = Regex.Replace(existing, pattern, stamped.Replace("$", "$$"));
                            } else if (existing == "[]") {
                                existing = "[" + stamped + "]";
                            } else {
                                existing = existing.Substring(0, existing.Length - 1) + "," + stamped + "]";
                            }
                            File.WriteAllText(dbFile, existing, Encoding.UTF8);
                        }
                    }
                    SendJson(stream, 200, "OK", "{\"ok\":true}");
                    return;
                }

                if (method == "GET" && rawPath == "/api/leads") {
                    string dbFile = Path.Combine(root, "leads-data.json");
                    string data = "[]";
                    lock (FileLock) {
                        if (File.Exists(dbFile)) data = File.ReadAllText(dbFile, Encoding.UTF8);
                    }
                    SendJson(stream, 200, "OK", data);
                    return;
                }

                string rel = rawPath.TrimStart('/');
                if (string.IsNullOrEmpty(rel)) rel = "index.html";
                rel = Uri.UnescapeDataString(rel);
                string file = Path.GetFullPath(Path.Combine(root, rel));

                if (file.StartsWith(root, StringComparison.OrdinalIgnoreCase) && File.Exists(file)) {
                    string ext = Path.GetExtension(file);
                    string ct = Mime.ContainsKey(ext) ? Mime[ext] : "application/octet-stream";
                    string cache = (ext == ".png" || ext == ".jpg" || ext == ".svg") ? "public, max-age=300" : "no-store, no-cache, must-revalidate";
                    byte[] body = File.ReadAllBytes(file);
                    byte[] hdr = Encoding.ASCII.GetBytes(
                        "HTTP/1.1 200 OK\r\nContent-Type: " + ct +
                        "\r\nContent-Length: " + body.Length +
                        "\r\nCache-Control: " + cache +
                        "\r\nConnection: close\r\n\r\n");
                    stream.Write(hdr, 0, hdr.Length);
                    stream.Write(body, 0, body.Length);
                } else {
                    byte[] hdr = Encoding.ASCII.GetBytes("HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
                    stream.Write(hdr, 0, hdr.Length);
                }
            }
        } catch {
            // Ignore transient client disconnect
        }
    }
}
'@

Add-Type -TypeDefinition $code
[FastStaticServer]::Run($root, $port)

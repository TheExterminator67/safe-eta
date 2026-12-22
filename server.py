"""Safe ETA local server. The app runs entirely in the browser; this only serves the web/ folder.
Usage: python3 server.py   (PORT=9000 python3 server.py to change the port)"""
import functools, http.server, os, threading, webbrowser, sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "web")

def main():
    port = int(os.environ.get("PORT", "8765"))
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", port), handler)
    url = "http://127.0.0.1:%d/" % port
    print("Safe ETA is running at " + url)
    print("Press Ctrl+C to stop.")
    if "--no-browser" not in sys.argv:
        threading.Timer(0.6, lambda: webbrowser.open(url)).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")

if __name__ == "__main__":
    main()

import { useEffect, useRef, useState } from "react";
import { predictImage } from "../lib/api";
import { ChevronDown } from "lucide-react";

export default function Scanner() {
  const [mode, setMode] = useState("upload"); // "upload" | "camera"
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const [openDetail, setOpenDetail] = useState(false);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [streaming, setStreaming] = useState(false);
  const [autoOn, setAutoOn] = useState(true);
  const [stableHits, setStableHits] = useState(0);
  const CONFIRM_HITS = 5; // butuh 5 frame berturut-turut di atas threshold

  useEffect(() => {
    if (mode !== "camera") return;
    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setStreaming(true);
      } catch (e) {
        setError("Tidak bisa mengakses kamera.");
      }
    })();
    return () => {
      if (videoRef.current?.srcObject) {
        const tracks = videoRef.current.srcObject.getTracks();
        tracks.forEach((t) => t.stop());
      }
      setStreaming(false);
    };
  }, [mode]);

  // loop auto-scan (debounce 400 ms)
  useEffect(() => {
    if (!(mode === "camera" && streaming && autoOn)) return;
    let id;
    const loop = async () => {
      try {
        const file = await grabFrameAsFile();
        const json = await predictImage(file);
        const p = json?.prob_inlier ?? 0;
        if (p >= json.threshold) {
          setStableHits((h) => h + 1);
          if (stableHits + 1 >= CONFIRM_HITS) {
            setResult(json);
            setAutoOn(false); // hentikan auto setelah konfirmasi
          }
        } else {
          setStableHits(0);
        }
      } catch (e) {}
      id = setTimeout(loop, 400);
    };
    loop();
    return () => clearTimeout(id);
  }, [mode, streaming, autoOn, stableHits]);

  async function grabFrameAsFile() {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const w = Math.min(640, video.videoWidth || 640);
    const h = Math.min(640, video.videoHeight || 480);
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, w, h);
    const blob = await new Promise((res) => canvas.toBlob(res, "image/jpeg", 0.92));
    return new File([blob], "frame.jpg", { type: "image/jpeg" });
  }

  async function onUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setResult(null);
    setLoading(true);
    try {
      const json = await predictImage(file);
      setResult(json);
    } catch (e) {
      setError(e.message || "Gagal memproses gambar");
    } finally {
      setLoading(false);
    }
  }

  async function manualShot() {
    setError("");
    setResult(null);
    setLoading(true);
    try {
      const file = await grabFrameAsFile();
      const json = await predictImage(file);
      setResult(json);
    } catch (e) {
      setError("Gagal memproses frame kamera");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section id="scanner" className="min-h-screen grid place-items-center snap-start scroll-mt-16 px-4">
      <div className="w-full max-w-4xl">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-semibold">Scanner</h2>
          <div className="inline-flex rounded-xl bg-white p-1">
            <button className={`px-4 py-2 rounded-lg text-sm transition ${mode === "upload" ? "bg-orange-400 text-white" : "text-neutral-400 hover:text-orange-400"}`} onClick={() => setMode("upload")}>
              Upload
            </button>
            <button className={`px-4 py-2 rounded-lg text-sm transition ${mode === "camera" ? "bg-orange-400 text-white" : "text-neutral-400 hover:text-orange-400"}`} onClick={() => setMode("camera")}>
              Kamera
            </button>
          </div>
        </div>

        {mode === "upload" && (
          <div className="mt-6 bg-white text-neutral-800 rounded-2xl p-6">
            <input type="file" accept="image/*" onChange={onUpload} className="block w-full text-sm transition file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:bg-orange-400 file:text-white hover:file:bg-orange-300" />
            {loading && <p className="mt-4 text-neutral-400">Memproses...</p>}
          </div>
        )}

        {mode === "camera" && (
          <div className="mt-6 grid md:grid-cols-2 gap-6">
            <div className="relative rounded-2xl overflow-hidden border border-white">
              <video ref={videoRef} className="w-full h-auto" playsInline muted />
              <div className="absolute bottom-3 left-3 flex items-center gap-2">
                <button onClick={manualShot} className="px-4 py-2 rounded-xl transition bg-orange-400 hover:bg-orange-300">
                  Scan Sekali
                </button>
                <button onClick={() => setAutoOn((v) => !v)} className="px-3 py-2 rounded-xl bg-neutral-900 border border-neutral-700">
                  {autoOn ? "Auto-Scan: ON" : "Auto-Scan: OFF"}
                </button>
              </div>
            </div>
            <canvas ref={canvasRef} className="hidden" />
            <div className="p-4">
              <p className="text-neutral-400 text-sm">Auto-scan akan mengunci hasil jika probabilitas inlier melebihi threshold berturut-turut ({CONFIRM_HITS}x).</p>
              {loading && <p className="mt-2 text-neutral-400">Memproses frame...</p>}
            </div>
          </div>
        )}

        {error && <p className="mt-6 text-red-400">{error}</p>}

        {result && (
          <div className="mt-8 p-6 rounded-2xl bg-white text-neutral-800">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-semibold">Hasil</h3>
              <button
                onClick={() => setOpenDetail((o) => !o)}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-lg transition bg-orange-400 hover:bg-orange-300 text-sm text-white"
                aria-expanded={openDetail}
                aria-controls="result-detail"
              >
                Detail
                <ChevronDown className={`transition-transform ${openDetail ? "rotate-180" : ""}`} size={18} />
              </button>
            </div>

            <div className="grid md:grid-cols-3 gap-4 text-sm mt-4">
              <div className="col-span-2">
                <div className="text-orange-400 text-lg font-bold">{result.label}</div>
                <div className="text-orange-700 text-lg font-bold">Topeng Barong Bali</div>
              </div>
              <div>
                <div className="flex justify-between">
                  <span>Prob. Inlier</span>
                  <span>{result.prob_inlier}</span>
                </div>
                <div className="flex justify-between">
                  <span>Threshold</span>
                  <span>{result.threshold}</span>
                </div>
                <div className="flex justify-between">
                  <span>Keputusan</span>
                  <span className="font-semibold">{result.decision}</span>
                </div>
                <div className="flex justify-between">
                  <span>Latency</span>
                  <span>{result.latency_ms} ms</span>
                </div>
              </div>
            </div>

            <div id="result-detail" className={`overflow-hidden transition-[max-height,opacity] duration-300 ${openDetail ? "max-h-96 opacity-100" : "max-h-0 opacity-0"}`}>
              <div className="mt-4 rounded-xl bg-orange-800 p-4 text-sm text-neutral-300">
                <p className="mb-3">{result.explanation}</p>
                <div className="grid md:grid-cols-2 gap-3 text-xs text-neutral-400">
                  <div>
                    <div className="font-medium text-neutral-200 mb-1">Catatan</div>
                    <ul className="list-disc list-inside">
                      <li>Keputusan berbasis probabilitas inlier dari model OE.</li>
                      <li>Nilai di atas threshold → IN-DISTRIBUTION.</li>
                    </ul>
                  </div>
                  <div>
                    <div className="font-medium text-neutral-200 mb-1">Debug</div>
                    <pre className="rounded-lg p-2 overflow-x-auto">{JSON.stringify({ prob_inlier: result.prob_inlier, threshold: result.threshold }, null, 2)}</pre>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

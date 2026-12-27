"""Install the two pinned runtime assets without pip, npm or admin access."""
from pathlib import Path
import base64, hashlib, io, tarfile, time, urllib.request, zipfile
root = Path(__file__).resolve().parent
def fetch(url, algo, digest):
    for i in range(3):
        try:
            print("Downloading",url.split('/')[-1],flush=True)
            with urllib.request.urlopen(url, timeout=90) as response:
                data = response.read()
            if hashlib.new(algo,data).digest() != digest:
                raise ValueError("Package checksum mismatch")
            return io.BytesIO(data)
        except OSError:
            if i == 2: raise
            time.sleep(2)
def install():
    mask = root/'mask'
    if not (mask/'.ready').exists():
        package = fetch('https://registry.npmjs.org/@mediapipe/selfie_segmentation/-/selfie_segmentation-0.1.1675465747.tgz','sha512',base64.b64decode('IxYxNhwE5VwOm52L1yoFWYLP7q9Pd+NJjzOC5tlepfvEGaY3o9hslhUrx9BgseqdfZtKSDtd/4NfCSMjNzQalA=='))
        mask.mkdir(exist_ok=True)
        with tarfile.open(fileobj=package,mode='r:gz') as archive:
            for member in archive:
                name = Path(member.name).name
                if member.isfile() and member.name == 'package/'+name and name.startswith('selfie_segmentation'):
                    (mask/name).write_bytes(archive.extractfile(member).read())
        (mask/'.ready').touch()
    exe = root/'ffmpeg.exe'
    sha = '3256173f3f8bffd7df12227c68adf68025edb1832273a9530688a7bb1ed8edec'
    if not exe.exists() or hashlib.sha256(exe.read_bytes()).hexdigest()!=sha:
        wheel = fetch('https://files.pythonhosted.org/packages/d9/07/73b19acba7237928a8199c5526d9370b842bf51db457c4cbe835d7d2b9cd/imageio_ffmpeg-0.8.2-py3-none-win_amd64.whl','sha256',bytes.fromhex('c5d528e1daa9c17c71d7a600c31e1a0983ca739a20dd014159b2b7431b0b1ea7'))
        with zipfile.ZipFile(wheel) as archive:
            data = archive.read('imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v9.0.2.exe')
        if hashlib.sha256(data).hexdigest()!=sha: raise ValueError("Unexpected FFmpeg build")
        exe.write_bytes(data)
    print("Studio assets ready.")
if __name__=='__main__':
    install()

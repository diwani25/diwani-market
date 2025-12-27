import os
import sys
import subprocess

def install_pillow():
    try:
        import PIL
        print("Pillow is already installed.")
    except ImportError:
        print("Pillow not found. Installing...")
        subprocess.check_call([sys.executable, "-m", "pip", "install", "Pillow"])

def optimize_images(directory):
    from PIL import Image
    
    # Target max width for hero images
    MAX_WIDTH = 1600
    
    for filename in os.listdir(directory):
        if filename.lower().endswith(('.png', '.jpg', '.jpeg')):
            filepath = os.path.join(directory, filename)
            try:
                with Image.open(filepath) as img:
                    # Get current size
                    width, height = img.size
                    file_size = os.path.getsize(filepath)
                    
                    # Skip small images
                    if file_size < 150 * 1024 and width <= MAX_WIDTH: # < 150KB
                        print(f"Skipping {filename}: Already optimized ({file_size/1024:.1f}KB)")
                        continue
                        
                    print(f"Optimizing {filename}...")
                    print(f"  Original: {width}x{height}, {file_size/1024:.1f}KB")
                    
                    # Resize if too large
                    if width > MAX_WIDTH:
                        ratio = MAX_WIDTH / width
                        new_height = int(height * ratio)
                        img = img.resize((MAX_WIDTH, new_height), Image.Resampling.LANCZOS)
                    
                    # Optimization parameters
                    # For PNG, we can use optimize=True and reduce colors if needed, but keeping it simple first
                    # Convert to RGB if RGBA allows for better compression if transparency isn't needed,
                    # but these are UI elements, so transparency might be needed.
                    # We'll just save with optimize=True.
                    
                    # Overwrite file
                    img.save(filepath, optimize=True, quality=85)
                    
                    new_size = os.path.getsize(filepath)
                    print(f"  Result:   {img.size[0]}x{img.size[1]}, {new_size/1024:.1f}KB")
                    print(f"  Saved:    {(file_size - new_size)/1024:.1f}KB")
                    
            except Exception as e:
                print(f"Error processing {filename}: {e}")

if __name__ == "__main__":
    install_pillow()
    optimize_images("/home/fathi/market/market/frontend/public/images")

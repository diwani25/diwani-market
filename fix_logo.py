import base64
import os

png_path = r'c:\boot diwani\market\frontend\public\images\logo.png'
svg_path = r'c:\boot diwani\market\frontend\public\logo.svg'

# Check if PNG exists
if not os.path.exists(png_path):
    print(f"Error: PNG not found at {png_path}")
    exit(1)

# Read PNG and encode to base64
with open(png_path, "rb") as image_file:
    encoded_string = base64.b64encode(image_file.read()).decode('utf-8')

# Create SVG content with embedded image
svg_content = f'''<svg width="200" height="60" viewBox="0 0 200 60" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
    <image width="200" height="60" xlink:href="data:image/png;base64,{encoded_string}" />
</svg>'''

# Write to logo.svg
with open(svg_path, "w", encoding="utf-8") as svg_file:
    svg_file.write(svg_content)

print(f"Successfully converted logo.png to embedded logo.svg at {svg_path}")

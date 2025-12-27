const fs = require('fs');
const path = require('path');

const pngPath = path.join(__dirname, 'frontend', 'public', 'images', 'logo.png');
const svgPath = path.join(__dirname, 'frontend', 'public', 'logo.svg');

try {
                                        if (!fs.existsSync(pngPath)) {
                                                                                console.error(`Error: PNG not found at ${pngPath}`);
                                                                                process.exit(1);
                                        }

                                        const imageBuffer = fs.readFileSync(pngPath);
                                        const base64Image = imageBuffer.toString('base64');

                                        const svgContent = `<svg width="200" height="60" viewBox="0 0 200 60" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
    <image width="200" height="60" xlink:href="data:image/png;base64,${base64Image}" />
</svg>`;

                                        fs.writeFileSync(svgPath, svgContent);
                                        console.log(`Successfully converted logo.png to embedded logo.svg at ${svgPath}`);

} catch (error) {
                                        console.error('Error processing logo:', error);
                                        process.exit(1);
}

const https = require('https');
require('dotenv').config();

const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${process.env.GEMINI_API_KEY}`;

console.log("🔍 Probing Google API for available models...");

https.get(url, (res) => {
    let data = '';
    res.on('data', (chunk) => data += chunk);
    res.on('end', () => {
        try {
            const json = JSON.parse(data);
            if (json.models) {
                console.log("✅ Available Models for your API Key:");
                json.models.forEach(m => {
                    const name = m.name.split('/').pop();
                    const methods = m.supportedGenerationMethods.join(', ');
                    console.log(` - ${name} (Supports: ${methods})`);
                });
            } else {
                console.log("❌ Error from Google API:", JSON.stringify(json, null, 2));
            }
        } catch (e) {
            console.error("❌ Failed to parse response:", data);
        }
    });
}).on('error', (err) => {
    console.error("❌ Connection Error:", err.message);
});

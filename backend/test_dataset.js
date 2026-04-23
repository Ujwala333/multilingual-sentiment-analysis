const axios = require('axios');
const fs = require('fs');
const path = require('path');

const DATASET_PATH = path.join(__dirname, 'd9c6b97c76c547f7b7ac91afcc9a04dd-4d78dcc86ae48467801bcc4dc07c76be8133aaa0', 'gistfile1.txt');
const API_URL = 'http://localhost:3000/api/analyze';

async function verifyDataset() {
    console.log("🔍 Reading dataset...");

    try {
        const data = fs.readFileSync(DATASET_PATH, 'utf8');
        const lines = data.split('\n').filter(l => l.includes(','));

        // Skip header and take first 50 samples for verification
        const samples = lines.slice(1, 51).map(line => {
            const lastComma = line.lastIndexOf(',');
            return {
                comment: line.substring(0, lastComma).trim(),
                expected: line.substring(lastComma + 1).trim()
            };
        });

        console.log(`🚀 Sending ${samples.length} samples to the backend...`);

        const response = await axios.post(API_URL, {
            comments: samples.map(s => s.comment)
        });

        const results = response.data.analysis;
        let matches = 0;

        results.forEach((res, i) => {
            const expected = samples[i].expected;
            const isMatch = res.sentiment === expected;
            if (isMatch) matches++;

            console.log(`[${isMatch ? '✅' : '❌'}] Comment: "${res.comment.substring(0, 50)}..."`);
            console.log(`      Found: ${res.sentiment} | Expected: ${expected}`);
        });

        const accuracy = (matches / samples.length) * 100;
        console.log(`\n📊 Final Verification Accuracy: ${accuracy}%`);

        if (accuracy > 80) {
            console.log("⭐ BRAVO! The model is performing exceptionally well on your dataset.");
        } else {
            console.log("⚠️ Some discrepancies found. This might be due to subjective labeling in the dataset.");
        }

    } catch (error) {
        console.error("❌ verification failed:", error.message);
        console.log("💡 Tip: Make sure the backend is running (npm start) before running this test.");
    }
}

verifyDataset();

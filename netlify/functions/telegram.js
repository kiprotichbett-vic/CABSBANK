// netlify/functions/telegram.js
//
// Server-side proxy for Telegram Bot API.
// Reads TG_BOT_TOKEN and TG_CHAT_ID from Netlify environment variables.
// Called from the browser as:  /.netlify/functions/telegram/<method>?<query>

exports.handler = async (event) => {
    const BOT_TOKEN = process.env.TG_BOT_TOKEN;
    const CHAT_ID   = process.env.TG_CHAT_ID;

    // CORS preflight
    if (event.httpMethod === 'OPTIONS') {
        return {
            statusCode: 204,
            headers: {
                'Access-Control-Allow-Origin':  '*',
                'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type'
            }
        };
    }

    if (!BOT_TOKEN) {
        return json(500, { ok: false, error: 'TG_BOT_TOKEN env var is missing' });
    }

    // Extract the Telegram method name from the path
    // e.g. /.netlify/functions/telegram/sendMessage  →  "sendMessage"
    const segments = event.path.split('/').filter(Boolean);
    const method   = segments[segments.length - 1];
    const allowed  = [
        'sendMessage',
        'getUpdates',
        'answerCallbackQuery',
        'editMessageReplyMarkup',
        'setWebhook',
        'getMe'
    ];
    if (!allowed.includes(method)) {
        return json(400, { ok: false, error: `Unsupported method: ${method}` });
    }

    const qs  = event.rawQuery ? `?${event.rawQuery}` : '';
    const url = `https://api.telegram.org/bot${BOT_TOKEN}/${method}${qs}`;

    const init = {
        method: event.httpMethod,
        headers: { 'Content-Type': 'application/json' }
    };

    if (event.httpMethod === 'POST' && event.body) {
        let body;
        try { body = JSON.parse(event.body); }
        catch { return json(400, { ok: false, error: 'Invalid JSON body' }); }

        // Force chat_id to the configured one on sendMessage
        // — prevents an attacker who knows the URL from spamming other chats.
        if (method === 'sendMessage' && CHAT_ID) body.chat_id = CHAT_ID;

        init.body = JSON.stringify(body);
    }

    try {
        const res  = await fetch(url, init);
        const data = await res.json();
        return json(200, data);
    } catch (err) {
        return json(500, { ok: false, error: err.message });
    }
};

function json(statusCode, obj) {
    return {
        statusCode,
        headers: {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*'
        },
        body: JSON.stringify(obj)
    };
}

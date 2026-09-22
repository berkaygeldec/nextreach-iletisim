import { closingMessage, nextReply, startConversation } from './chatbot.js';

const panel = document.querySelector('#chat');
const log = panel.querySelector('.chat-log');
const form = panel.querySelector('form');
const input = form.querySelector('input');
let conversation = null;

function say(text, who = 'bot') {
  const bubble = document.createElement('p');
  bubble.className = `bubble ${who}`;
  bubble.textContent = text;
  log.append(bubble);
  log.scrollTop = log.scrollHeight;
}

async function submit(lead) {
  try {
    const res = await fetch('/api/leads', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(lead),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      say(body.error?.message ?? 'Talebiniz kaydedilemedi, lütfen biraz sonra yeniden deneyin.');
      return;
    }
    say(closingMessage(new Date()));
  } catch {
    say('Bağlantı kurulamadı, lütfen biraz sonra yeniden deneyin.');
  }
  form.hidden = true;
}

function open() {
  panel.hidden = false;
  if (!conversation) {
    const first = startConversation();
    conversation = first.state;
    say(first.reply);
  }
  input.focus();
}

for (const button of document.querySelectorAll('[data-open-chat]')) button.addEventListener('click', open);
panel.querySelector('[data-close-chat]').addEventListener('click', () => (panel.hidden = true));

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const text = input.value;
  input.value = '';
  if (!text.trim()) return;
  say(text, 'user');
  const result = nextReply(conversation, text);
  conversation = result.state;
  say(result.reply);
  if (result.done && result.lead) void submit(result.lead);
});

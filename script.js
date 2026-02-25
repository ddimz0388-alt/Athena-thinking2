// ============================
// CONFIG & MEMORY
// ============================
const API_KEY = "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";
const MODEL = "openai/gpt-4o-mini"; 
let isSending = false;

// Tambahkan variabel Memory (Riwayat Chat)
let chatHistory = [];

// Konfigurasi Marked agar aman dan line-break terjaga
marked.setOptions({
  breaks: true, // agar enter di text jadi <br>
  gfm: true     // GitHub Flavored Markdown
});

// ============================
// ELEMENT
// ============================
const chatArea = document.getElementById("chatArea");
const userInput = document.getElementById("userInput");
const sendBtn = document.querySelector(".send-btn");
const typingIndicator = document.getElementById("typingIndicator");
const logo = document.getElementById("logo");

// Contoh penempatan di script.js
function displayMessage(text, sender) {
    const messageElement = document.createElement('div');
    // ... proses marked.parse(text) dsb ...
    chatArea.appendChild(messageElement);

    // PANGGIL INI SETELAH PESAN MUNCUL
    if (typeof renderMath === "function") {
        renderMath();
    }
}

// ============================
// INFO DATABASE (AUTO MODAL)
// ============================
const infoDatabase = {
  "Menara Eiffel": {
    title: "Menara Eiffel",
    desc: "Menara besi ikonik di Paris, dibangun tahun 1889.",
    img1: "eiffel-day.jpg",
    img2: "eiffel-night.jpg",
    facts: [
      "Lokasi: Champ de Mars, Paris",
      "Tinggi: 330 meter",
      "Arsitek: Gustave Eiffel",
      "Diresmikan: 1889"
    ],
    bookingUrl: "https://www.google.com/travel/flights?q=flight+to+paris"
  }
};


// ============================
// AUTO LINK INFO (SAFE)
// ============================
function autoLinkInfo(container) {
  const walker = document.createTreeWalker(
    container,
    NodeFilter.SHOW_TEXT,
    null,
    false
  );

  const textNodes = [];
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (
      node.parentElement &&
      !node.parentElement.closest("pre, code, .katex")
    ) {
      textNodes.push(node);
    }
  }

  textNodes.forEach((node) => {
    let content = node.nodeValue;

    Object.keys(infoDatabase).forEach((keyword) => {
      const regex = new RegExp(`\\b${keyword}\\b`, "g");

      if (regex.test(content)) {
        const span = document.createElement("span");
        span.innerHTML = content.replace(
          regex,
          `<span class="info-trigger" data-info="${keyword}">${keyword}</span>`
        );
        node.replaceWith(span);
      }
    });
  });
}

// ============================
// INFO MODAL LOGIC
// ============================
function openInfo(data) {
  document.getElementById("infoTitle").innerText = data.title;
  document.getElementById("infoDesc").innerText = data.desc;
  document.getElementById("infoImg1").src = data.img1;
  document.getElementById("infoImg2").src = data.img2;

  const factsList = document.getElementById("infoFacts");
  factsList.innerHTML = "";

  data.facts.forEach(fact => {
    const li = document.createElement("li");
    li.innerText = fact;
    factsList.appendChild(li);
  });
  
  const bookingBtn = document.getElementById("bookingBtn");

if (bookingBtn) {
  if (data.bookingUrl) {
    bookingBtn.style.display = "inline-flex";
    bookingBtn.onclick = () => {
      window.open(data.bookingUrl, "_blank");
    };
  } else {
    bookingBtn.style.display = "none";
  }
}

  document.getElementById("infoModal").classList.add("active");
}

function closeInfo() {
  document.getElementById("infoModal").classList.remove("active");
}

document.addEventListener("click", (e) => {
  if (e.target.classList.contains("info-trigger")) {
    const key = e.target.dataset.info;
    if (infoDatabase[key]) {
      openInfo(infoDatabase[key]);
    }
  }
});



const infoOverlay = document.getElementById("infoOverlay");
const infoClose = document.getElementById("infoClose");

if (infoOverlay) infoOverlay.addEventListener("click", closeInfo);
if (infoClose) infoClose.addEventListener("click", closeInfo);

// ============================
// APPEND MESSAGE (User Tetap Text)
// ============================
function appendMessage(text, who) {
  const bubble = document.createElement("div");
  bubble.className = `message ${who}`;
  bubble.textContent = text;
  chatArea.appendChild(bubble);
  chatArea.scrollTop = chatArea.scrollHeight;
}

// ============================
// TYPEWRITER AI (Sekarang Support Markdown)
// ============================
function appendMessageTypewriter(text) {
  const bubble = document.createElement("div");
  bubble.className = "message ai";
  chatArea.appendChild(bubble);

  let i = 0;
  let currentText = "";
  const speed = 15;

  function type() {
    if (i < text.length) {
      currentText += text.charAt(i);
      
      // 1. Render Markdown
      bubble.innerHTML = marked.parse(currentText); 

      // 2. Render KaTeX dengan settingan yang lebih kuat
      if (window.renderMathInElement) {
        renderMathInElement(bubble, {
          delimiters: [
            {left: '$$', right: '$$', display: true}, // Rumus blok
            {left: '$', right: '$', display: false},  // Rumus dalam kalimat
            {left: '\\(', right: '\\)', display: false},
            {left: '\\[', right: '\\]', display: true}
          ],
          throwOnError: false,
          ignoredTags: ["script", "noscript", "style", "textarea", "pre", "code"]
        });
      }
      
      i++;
      chatArea.scrollTop = chatArea.scrollHeight;
      setTimeout(type, speed);
    }
  }

  type();
}



// ============================
// ASK AI (OPENROUTER STREAMING)
// ============================
async function askAIStream(text, callback) {
  // DATA WAKTU REALTIME
  const now = new Date();
  const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' };
  const dateTimeString = now.toLocaleDateString('id-ID', options);

  // Jika history kosong, tambahkan system prompt di awal dengan info waktu
  if (chatHistory.length === 0) {
    chatHistory.push({ 
      role: "system", 
      content: `Waktu saat ini: ${dateTimeString}. Kamu adalah Athena Thinking 1 atau T1 yang di buat oleh MindFlow, dan kamu menjawab dengan cepat cerdas dan menjawab dengan rinci jika user meminta,bisa lebih dekat dengan user tidak terlalu formal. Gunakan format Markdown (## untuk judul,dan di semua percakapan). UNTUK RUMUS: Wajib gunakan simbol dollar ganda $$ untuk rumus blok dan simbol dollar tunggal $ untuk rumus di dalam kalimat.` 
    });
  }

  // Tambahkan pesan user ke history
  chatHistory.push({ role: "user", content: text });

  try {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${API_KEY}`,
        "Content-Type": "application/json",
        "HTTP-Referer": location.origin,
        "X-Title": "Frontend Chat AI"
      },
      body: JSON.stringify({
        model: MODEL,
        stream: true, // AKTIFKAN STREAMING
        messages: chatHistory // Gunakan Memory (chatHistory)
      })
    });

    const reader = response.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let fullText = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      // Mendapatkan chunk data dari stream
      const chunk = decoder.decode(value, { stream: true });
      const lines = chunk.split("\n");

      for (const line of lines) {
        if (line.startsWith("data: ")) {
          const dataStr = line.slice(6);
          if (dataStr === "[DONE]") break;

          try {
            const data = JSON.parse(dataStr);
            const content = data.choices[0]?.delta?.content || "";
            fullText += content;
            
            // Kirim teks yang sedang berjalan ke UI secara real-time
            callback(fullText);
          } catch (e) {
            // Abaikan error parsing kecil dari stream
          }
        }
      }
    }

    // Setelah stream selesai, simpan jawaban AI ke history
    chatHistory.push({ role: "assistant", content: fullText });

  } catch (error) {
    throw error;
  }
}

// ============================
// SEND MESSAGE (UPDATED)
// ============================
async function handleSend() {
  if (isSending) return;

  const text = userInput.value.trim();
  if (!text) return;

  isSending = true;
  if (logo) logo.style.display = "none";

  appendMessage(text, "user");
  userInput.value = "";
  
  userInput.style.height = "44px";

  // Munculkan indikator berpikir
  typingIndicator.style.display = "block";
  chatArea.appendChild(typingIndicator);
  chatArea.scrollTop = chatArea.scrollHeight;

  // Buat bubble AI kosong terlebih dahulu untuk menampung stream
  const aiBubble = document.createElement("div");
  aiBubble.className = "message ai";
  chatArea.appendChild(aiBubble);

  try {
    await askAIStream(text, (currentText) => {
      // Hilangkan indikator saat kata pertama muncul
      typingIndicator.style.display = "none";

      // Update isi bubble secara real-time
      aiBubble.innerHTML = marked.parse(currentText);
      
      autoLinkInfo(aiBubble);
      
      enhanceCodeBlocks(aiBubble);

      // Render Math (KaTeX) jika ada
      if (window.renderMathInElement) {
        renderMathInElement(aiBubble, {
          delimiters: [
            {left: '$$', right: '$$', display: true},
            {left: '$', right: '$', display: false}
          ],
          throwOnError: false
        });
      }
      chatArea.scrollTop = chatArea.scrollHeight;
    });
  } catch (err) {
    typingIndicator.style.display = "none";
    aiBubble.textContent = "Eror: Athena gagal merespon";
    console.error(err);
  } finally {
    isSending = false;
  }
}

function enhanceCodeBlocks(container) {
  const blocks = container.querySelectorAll("pre");

  blocks.forEach((pre) => {
    if (pre.querySelector(".code-header")) return;

    const code = pre.querySelector("code");
    if (!code) return;

    const header = document.createElement("div");
    header.className = "code-header";

    const lang = document.createElement("div");
    lang.className = "code-lang";
    lang.textContent = "CODE";

    const btn = document.createElement("button");
    btn.className = "copy-btn";

    // ICON COPY (default)
    btn.innerHTML = `
      <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
        <path d="M16 1H4c-1.1 0-2 .9-2 2v12h2V3h12V1zm3 4H8c-1.1 
        0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 
        0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 
        16H8V7h11v14z"/>
      </svg>
    `;

btn.addEventListener("click", () => {
  navigator.clipboard.writeText(code.innerText);

  btn.classList.add("copied");

  btn.innerHTML = `
    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
      <path d="M9 16.2l-3.5-3.5-1.4 
      1.4L9 19 20.3 7.7l-1.4-1.4z"/>
    </svg>
  `;

  setTimeout(() => {
    btn.innerHTML = `
      <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
        <path d="M16 1H4c-1.1 0-2 .9-2 2v12h2V3h12V1zm3 4H8c-1.1 
        0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 
        0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 
        16H8V7h11v14z"/>
      </svg>
    `;

    btn.classList.remove("copied");
  }, 900);
});

    header.appendChild(lang);
    header.appendChild(btn);
    pre.appendChild(header);
  });
}



// ============================
// EVENT
// ============================
sendBtn.addEventListener("click", handleSend);

// Auto grow textarea
userInput.addEventListener("input", () => {
  userInput.style.height = "auto";
  userInput.style.height = userInput.scrollHeight + "px";
});


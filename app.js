
const $ = id => document.getElementById(id);

const messagesEl = $("messages");
const historyEl = $("history");
const input = $("messageInput");

let chats = JSON.parse(localStorage.getItem("chatgpt_chats") || "[]");
let currentChat = null;
let selectedModel = "gpt-4.1-mini";
let busy = false;

function save() {
  localStorage.setItem("chatgpt_chats", JSON.stringify(chats));
}

function createChat() {
  const chat = {
    id: Date.now().toString(),
    title: "Новый чат",
    messages: [],
    model: selectedModel
  };

  chats.unshift(chat);
  currentChat = chat.id;
  save();
  render();
  input.focus();
}

function getChat() {
  return chats.find(c => c.id === currentChat);
}

function escapeHTML(str) {
  return String(str).replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[c]);
}

function formatText(text) {
  let safe = escapeHTML(text);

  safe = safe.replace(/```([\w-]*)\n?([\s\S]*?)```/g,
    (_, lang, code) =>
      `<pre><code>${code}</code></pre>`
  );

  safe = safe.replace(/`([^`]+)`/g, "<code>$1</code>");
  safe = safe.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
  safe = safe.replace(/\n/g, "<br>");

  return safe;
}

function render() {
  historyEl.innerHTML = "";

  chats.forEach(chat => {
    const item = document.createElement("div");
    item.className = "history-item" +
      (chat.id === currentChat ? " active" : "");

    const name = document.createElement("span");
    name.className = "history-name";
    name.textContent = chat.title;

    const del = document.createElement("button");
    del.className = "delete-chat";
    del.textContent = "×";
    del.title = "Удалить чат";

    item.append(name, del);

    name.onclick = () => {
      currentChat = chat.id;
      render();
    };

    del.onclick = e => {
      e.stopPropagation();

      chats = chats.filter(c => c.id !== chat.id);

      if (currentChat === chat.id) {
        currentChat = chats[0]?.id || null;
      }

      save();
      render();
    };

    historyEl.appendChild(item);
  });

  const chat = getChat();

  messagesEl.innerHTML = "";

  $("welcome").classList.toggle(
    "hidden",
    !!(chat && chat.messages.length)
  );

  if (!chat) return;

  chat.messages.forEach(message => {
    const row = document.createElement("div");
    row.className = "message " + message.role;

    if (message.role === "assistant") {
      const avatar = document.createElement("div");
      avatar.className = "message-avatar";
      avatar.textContent = "✳";
      row.appendChild(avatar);
    }

    const content = document.createElement("div");
    content.className = "message-content";
    content.innerHTML = formatText(message.content);

    row.appendChild(content);
    messagesEl.appendChild(row);
  });

  messagesEl.scrollTop = messagesEl.scrollHeight;
}

async function sendMessage(text) {
  text = text.trim();

  if (!text || busy) return;

  if (!currentChat) createChat();

  const chat = getChat();

  if (!chat) return;

  busy = true;
  $("sendButton").disabled = true;

  chat.messages.push({
    role: "user",
    content: text
  });

  if (chat.messages.length === 1) {
    chat.title = text.slice(0, 35);
  }

  input.value = "";
  input.style.height = "auto";

  save();
  render();

  const loading = document.createElement("div");
  loading.className = "message assistant";
  loading.id = "loadingMessage";
  loading.innerHTML =
    '<div class="message-avatar">✳</div><div class="message-content">Думаю...</div>';

  messagesEl.appendChild(loading);
  messagesEl.scrollTop = messagesEl.scrollHeight;

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: chat.model || selectedModel,
        messages: chat.messages
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Ошибка ответа сервера");
    }

    chat.messages.push({
      role: "assistant",
      content: data.reply
    });

  } catch (error) {
    chat.messages.push({
      role: "assistant",
      content: "Ошибка: " + error.message
    });
  }

  busy = false;
  $("sendButton").disabled = false;

  save();
  render();
}

$("sendButton").onclick = () => sendMessage(input.value);

input.addEventListener("keydown", e => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendMessage(input.value);
  }
});

input.addEventListener("input", () => {
  input.style.height = "auto";
  input.style.height = Math.min(input.scrollHeight, 180) + "px";
});

$("newChat").onclick = createChat;

$("openSidebar").onclick = () => {
  $("sidebar").classList.add("open");
};

$("closeSidebar").onclick = () => {
  $("sidebar").classList.remove("open");
};

$("modelButton").onclick = () => {
  $("modelMenu").classList.toggle("hidden");
};

document.querySelectorAll("[data-model]").forEach(button => {
  button.onclick = () => {
    selectedModel = button.dataset.model;

    const chat = getChat();
    if (chat) chat.model = selectedModel;

    $("modelButton").innerHTML =
      (selectedModel === "gpt-4.1" ? "GPT-4.1" : "ChatGPT") + " <span>⌄</span>";

    $("modelMenu").classList.add("hidden");
    save();
  };
});

document.querySelectorAll("[data-prompt]").forEach(button => {
  button.onclick = () => sendMessage(button.dataset.prompt);
});

$("settingsButton").onclick = () => {
  $("settingsModal").classList.remove("hidden");
};

$("closeSettings").onclick = () => {
  $("settingsModal").classList.add("hidden");
};

$("darkTheme").onchange = () => {
  if ($("darkTheme").checked) {
    document.body.classList.remove("light");
    $("lightTheme").checked = false;
  }
};

$("lightTheme").onchange = () => {
  if ($("lightTheme").checked) {
    document.body.classList.add("light");
    $("darkTheme").checked = false;
  }
};

$("clearHistory").onclick = () => {
  if (!confirm("Удалить все чаты?")) return;

  chats = [];
  currentChat = null;

  save();
  render();

  $("settingsModal").classList.add("hidden");
};

$("shareButton").onclick = async () => {
  const chat = getChat();

  if (!chat || !chat.messages.length) {
    alert("Сначала начните разговор.");
    return;
  }

  const text = chat.messages.map(m =>
    (m.role === "user" ? "Вы: " : "ChatGPT: ") + m.content
  ).join("\n\n");

  try {
    await navigator.clipboard.writeText(text);
    alert("Переписка скопирована!");
  } catch {
    alert("Не удалось скопировать переписку.");
  }
};

// Голосовой ввод
$("voiceButton").onclick = () => {
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    alert("Голосовой ввод не поддерживается этим браузером.");
    return;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = "ru-RU";
  recognition.interimResults = false;

  recognition.onresult = event => {
    input.value += event.results[0][0].transcript;
    input.focus();
  };

  recognition.start();
};

// Прикрепление текстовых файлов
$("attachButton").onclick = () => $("fileInput").click();

$("fileInput").onchange = async event => {
  const file = event.target.files[0];

  if (!file) return;

  if (!/\.(txt|md|csv)$/i.test(file.name)) {
    alert("Пока поддерживаются TXT, MD и CSV файлы.");
    event.target.value = "";
    return;
  }

  if (file.size > 100000) {
    alert("Файл слишком большой. Максимум 100 КБ.");
    event.target.value = "";
    return;
  }

  const content = await file.text();
  input.value += `\n\nФайл ${file.name}:\n${content}`;
  input.focus();
  event.target.value = "";
};

if (chats.length) {
  currentChat = chats[0].id;
}

render();

class ChatBot {
  static instance = null;
  
  constructor(config) {
    this.config = {
      apiEndpoint: config.apiEndpoint || '/chat',
      theme: config.theme || 'dark',
      position: config.position || 'bottom-right',
      ...config
    };
    
    this.sessionId = this.getOrCreateSessionId();
    this.messages = [];
    this.isOpen = false;
    this.isLoading = false;
    
    this.init();
  }
  
  static init(config) {
    if (!ChatBot.instance) {
      ChatBot.instance = new ChatBot(config);
    }
    return ChatBot.instance;
  }
  
  getOrCreateSessionId() {
    let sessionId = localStorage.getItem('chatbot_session_id');
    if (!sessionId) {
      sessionId = 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
      localStorage.setItem('chatbot_session_id', sessionId);
    }
    return sessionId;
  }
  
  init() {
    this.createWidget();
    this.attachEventListeners();
    this.injectStyles();
  }
  
  injectStyles() {
    if (document.getElementById('chatbot-styles')) return;
    
    const style = document.createElement('style');
    style.id = 'chatbot-styles';
    style.textContent = `
      ${this.getStyles()}
    `;
    document.head.appendChild(style);
  }
  
  getStyles() {
    return `
      /* Chatbot Container */
      .chatbot-widget {
        position: fixed;
        bottom: 20px;
        right: 20px;
        width: 400px;
        height: 600px;
        border-radius: 16px;
        box-shadow: 0 5px 40px rgba(0, 0, 0, 0.3);
        display: flex;
        flex-direction: column;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
        z-index: 9999;
        transform: translateY(100px);
        opacity: 0;
        transition: all 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
        pointer-events: none;
      }
      
      .chatbot-widget.open {
        transform: translateY(0);
        opacity: 1;
        pointer-events: auto;
      }
      
      /* Thème Dark - Couleurs AWS */
      .chatbot-widget.dark {
        background: linear-gradient(135deg, #0f172a 0%, #1a1f3a 100%);
        color: #e0e7ff;
      }
      
      /* Header */
      .chatbot-header {
        background: linear-gradient(135deg, #ff9900 0%, #ff6b35 100%);
        color: white;
        padding: 20px;
        border-radius: 16px 16px 0 0;
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-weight: 600;
        font-size: 16px;
        box-shadow: 0 4px 12px rgba(255, 153, 0, 0.3);
      }
      
      .chatbot-header-title {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      
      .chatbot-header-icon {
        font-size: 20px;
        animation: float 3s ease-in-out infinite;
      }
      
      @keyframes float {
        0%, 100% { transform: translateY(0px); }
        50% { transform: translateY(-10px); }
      }
      
      .chatbot-close-btn {
        background: rgba(255, 255, 255, 0.2);
        border: none;
        color: white;
        width: 32px;
        height: 32px;
        border-radius: 8px;
        cursor: pointer;
        font-size: 18px;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: all 0.2s;
      }
      
      .chatbot-close-btn:hover {
        background: rgba(255, 255, 255, 0.3);
        transform: scale(1.1);
      }
      
      /* Messages Container */
      .chatbot-messages {
        flex: 1;
        overflow-y: auto;
        padding: 20px;
        display: flex;
        flex-direction: column;
        gap: 12px;
        background: linear-gradient(180deg, #0f172a 0%, #1e1b4b 100%);
      }
      
      .chatbot-messages::-webkit-scrollbar {
        width: 6px;
      }
      
      .chatbot-messages::-webkit-scrollbar-track {
        background: rgba(255, 153, 0, 0.1);
        border-radius: 3px;
      }
      
      .chatbot-messages::-webkit-scrollbar-thumb {
        background: linear-gradient(180deg, #ff9900, #ff6b35);
        border-radius: 3px;
      }
      
      /* Messages */
      .chatbot-message {
        animation: slideIn 0.3s ease-out;
        word-wrap: break-word;
      }
      
      @keyframes slideIn {
        from {
          opacity: 0;
          transform: translateY(10px);
        }
        to {
          opacity: 1;
          transform: translateY(0);
        }
      }
      
      .chatbot-message.user {
        display: flex;
        justify-content: flex-end;
      }
      
      .chatbot-message.assistant {
        display: flex;
        justify-content: flex-start;
      }
      
      .chatbot-message-content {
        max-width: 80%;
        padding: 12px 16px;
        border-radius: 12px;
        font-size: 14px;
        line-height: 1.5;
      }
      
      .chatbot-message.user .chatbot-message-content {
        background: linear-gradient(135deg, #ff9900, #ff6b35);
        color: white;
        border-bottom-right-radius: 4px;
        box-shadow: 0 2px 8px rgba(255, 153, 0, 0.3);
      }
      
      .chatbot-message.assistant .chatbot-message-content {
        background: rgba(99, 102, 241, 0.15);
        color: #c7d2fe;
        border: 1px solid rgba(99, 102, 241, 0.3);
        border-bottom-left-radius: 4px;
      }
      
      /* Input Container */
      .chatbot-input-container {
        padding: 16px;
        background: linear-gradient(180deg, #1e1b4b, #0f172a);
        border-top: 1px solid rgba(255, 153, 0, 0.1);
        border-radius: 0 0 16px 16px;
        display: flex;
        gap: 10px;
      }
      
      .chatbot-input {
        flex: 1;
        padding: 12px 16px;
        border: 2px solid rgba(255, 153, 0, 0.3);
        border-radius: 8px;
        background: rgba(255, 255, 255, 0.05);
        color: #e0e7ff;
        font-size: 14px;
        transition: all 0.2s;
        resize: none;
      }
      
      .chatbot-input:focus {
        outline: none;
        border-color: #ff9900;
        background: rgba(255, 255, 255, 0.08);
        box-shadow: 0 0 12px rgba(255, 153, 0, 0.2);
      }
      
      .chatbot-input::placeholder {
        color: rgba(224, 231, 255, 0.5);
      }
      
      .chatbot-send-btn {
        padding: 12px 16px;
        background: linear-gradient(135deg, #ff9900, #ff6b35);
        border: none;
        border-radius: 8px;
        color: white;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.2s;
        display: flex;
        align-items: center;
        justify-content: center;
        min-width: 50px;
      }
      
      .chatbot-send-btn:hover:not(:disabled) {
        transform: translateY(-2px);
        box-shadow: 0 4px 16px rgba(255, 153, 0, 0.4);
      }
      
      .chatbot-send-btn:disabled {
        opacity: 0.6;
        cursor: not-allowed;
      }
      
      /* Floating Button */
      .chatbot-toggle-btn {
        position: fixed;
        bottom: 20px;
        right: 20px;
        width: 60px;
        height: 60px;
        border-radius: 50%;
        background: linear-gradient(135deg, #ff9900, #ff6b35);
        border: none;
        color: white;
        font-size: 28px;
        cursor: pointer;
        box-shadow: 0 4px 20px rgba(255, 153, 0, 0.4);
        display: flex;
        align-items: center;
        justify-content: center;
        transition: all 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
        z-index: 9998;
        animation: pulse 2s ease-in-out infinite;
      }
      
      @keyframes pulse {
        0%, 100% { box-shadow: 0 4px 20px rgba(255, 153, 0, 0.4); }
        50% { box-shadow: 0 4px 30px rgba(255, 153, 0, 0.6); }
      }
      
      .chatbot-toggle-btn:hover {
        transform: scale(1.1);
        box-shadow: 0 6px 30px rgba(255, 153, 0, 0.6);
      }
      
      .chatbot-toggle-btn.hidden {
        display: none;
      }
      
      /* Loading indicator */
      .chatbot-typing {
        display: flex;
        gap: 4px;
        padding: 12px 16px;
        background: rgba(99, 102, 241, 0.15);
        border: 1px solid rgba(99, 102, 241, 0.3);
        border-radius: 12px;
        width: fit-content;
      }
      
      .chatbot-typing span {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: #ff9900;
        animation: typing 1.4s infinite;
      }
      
      .chatbot-typing span:nth-child(2) {
        animation-delay: 0.2s;
      }
      
      .chatbot-typing span:nth-child(3) {
        animation-delay: 0.4s;
      }
      
      @keyframes typing {
        0%, 60%, 100% {
          opacity: 0.3;
          transform: translateY(0);
        }
        30% {
          opacity: 1;
          transform: translateY(-10px);
        }
      }
      
      /* Responsive */
      @media (max-width: 480px) {
        .chatbot-widget {
          width: calc(100% - 20px);
          height: 70vh;
          right: 10px;
          bottom: 80px;
        }
        
        .chatbot-message-content {
          max-width: 85%;
          font-size: 13px;
        }
      }
    `;
  }
  
  createWidget() {
    // Container principal
    const container = document.createElement('div');
    container.innerHTML = `
      <div class="chatbot-widget ${this.config.theme}" id="chatbot-widget">
        <!-- Header -->
        <div class="chatbot-header">
          <div class="chatbot-header-title">
            <span class="chatbot-header-icon">⚙️</span>
            <span>Assistant DevOps-IA</span>
          </div>
          <button class="chatbot-close-btn" id="chatbot-close">×</button>
        </div>
        
        <!-- Messages -->
        <div class="chatbot-messages" id="chatbot-messages">
          <div class="chatbot-message assistant">
            <div class="chatbot-message-content">
              👋 Bonjour! Je suis votre assistant spécialisé en DevOps, AWS, Terraform, Docker, Kubernetes et IA. Comment puis-je vous aider?
            </div>
          </div>
        </div>
        
        <!-- Input -->
        <div class="chatbot-input-container">
          <input 
            type="text" 
            class="chatbot-input" 
            id="chatbot-input" 
            placeholder="Posez une question sur AWS, Terraform, K8s..."
            maxlength="2000"
          >
          <button class="chatbot-send-btn" id="chatbot-send">➤</button>
        </div>
      </div>
    `;
    
    // Toggle button
    const toggle = document.createElement('button');
    toggle.className = 'chatbot-toggle-btn';
    toggle.id = 'chatbot-toggle';
    toggle.innerHTML = '💬';
    toggle.title = 'Ouvrir le chat';
    
    document.body.appendChild(container);
    document.body.appendChild(toggle);
    
    this.widgetEl = document.getElementById('chatbot-widget');
    this.toggleBtn = toggle;
  }
  
  attachEventListeners() {
    const sendBtn = document.getElementById('chatbot-send');
    const input = document.getElementById('chatbot-input');
    const closeBtn = document.getElementById('chatbot-close');
    const toggleBtn = document.getElementById('chatbot-toggle');
    
    // Envoyer message
    const sendMessage = async () => {
      const message = input.value.trim();
      if (!message || this.isLoading) return;
      
      input.value = '';
      this.addMessage(message, 'user');
      this.isLoading = true;
      sendBtn.disabled = true;
      
      try {
        const response = await fetch(this.config.apiEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message,
            session_id: this.sessionId
          })
        });
        
        const data = await response.json();
        
        if (data.error) {
          this.addMessage(`❌ Erreur: ${data.error}`, 'assistant');
        } else {
          this.addMessage(data.response, 'assistant');
          // Track analytics
          this.trackMessage(message, data.response);
        }
      } catch (error) {
        this.addMessage('❌ Erreur de connexion. Veuillez réessayer.', 'assistant');
      } finally {
        this.isLoading = false;
        sendBtn.disabled = false;
        input.focus();
      }
    };
    
    sendBtn.addEventListener('click', sendMessage);
    input.addEventListener('keypress', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
      }
    });
    
    // Toggle widget
    toggleBtn.addEventListener('click', () => this.toggle());
    closeBtn.addEventListener('click', () => this.close());
    
    // Focus input
    input.addEventListener('focus', () => {
      if (!this.isOpen) this.open();
    });
  }
  
  addMessage(text, role) {
    const messagesContainer = document.getElementById('chatbot-messages');
    const messageEl = document.createElement('div');
    messageEl.className = `chatbot-message ${role}`;
    
    const content = document.createElement('div');
    content.className = 'chatbot-message-content';
    content.textContent = text;
    
    messageEl.appendChild(content);
    messagesContainer.appendChild(messageEl);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  }
  
  toggle() {
    if (this.isOpen) {
      this.close();
    } else {
      this.open();
    }
  }
  
  open() {
    this.isOpen = true;
    this.widgetEl.classList.add('open');
    this.toggleBtn.classList.add('hidden');
    document.getElementById('chatbot-input').focus();
  }
  
  close() {
    this.isOpen = false;
    this.widgetEl.classList.remove('open');
    this.toggleBtn.classList.remove('hidden');
  }
  
  trackMessage(userMsg, assistantMsg) {
    // Analytics simple - envoyer à votre backend pour tracking
    const event = {
      sessionId: this.sessionId,
      timestamp: new Date().toISOString(),
      userMessage: userMsg,
      assistantMessage: assistantMsg,
      userMessageLength: userMsg.length,
      assistantMessageLength: assistantMsg.length
    };
    
    // Envoyer à un endpoint analytics (à implémenter)
    console.log('Analytics:', event);
  }
}

// Auto-initialiser si chargé
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    if (!window.ChatBot.instance) {
      console.log('ChatBot initialisé automatiquement');
    }
  });
}

window.ChatBot = ChatBot;

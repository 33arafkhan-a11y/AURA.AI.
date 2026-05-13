/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useRef, useEffect } from 'react';
import { Send, Sparkles, MessageCircle, MoreVertical, Plus, Image as ImageIcon, Mic, Code, FileText, ArrowRight } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import { Message } from './types';
import { geminiService } from './services/gemini';

export default function App() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    // Warm up voices for TTS
    const handleVoices = () => window.speechSynthesis.getVoices();
    window.speechSynthesis.addEventListener('voiceschanged', handleVoices);
    handleVoices();
    return () => window.speechSynthesis.removeEventListener('voiceschanged', handleVoices);
  }, []);

  const [isImageMode, setIsImageMode] = useState(false);
  const [isListening, setIsListening] = useState(false);

  const speak = (text: string) => {
    window.speechSynthesis.cancel(); // Stop any current speech
    const cleanText = text.replace(/[#*`_~]/g, '').replace(/\[.*?\]/g, ''); // Remove markdown and brackets
    const utterance = new SpeechSynthesisUtterance(cleanText);
    const voices = window.speechSynthesis.getVoices();
    
    // Gemini-style: Smooth, professional, often US English
    const preferredVoice = voices.find(v => v.name.includes('Google US English')) || 
                          voices.find(v => v.name.includes('Natural')) ||
                          voices.find(v => v.name.includes('Samantha')) ||
                          voices.find(v => v.lang === 'en-US') ||
                          voices[0];
    
    if (preferredVoice) utterance.voice = preferredVoice;
    
    utterance.pitch = 1.0;
    utterance.rate = 1.05; // Slightly faster for modern assistant feel
    window.speechSynthesis.speak(utterance);
  };

  const startListening = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Speech recognition is not supported in this browser.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onerror = () => setIsListening(false);
    
    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setInput(transcript);
      if (transcript.toLowerCase().includes('hey aura') || transcript.toLowerCase().includes('aura')) {
        handleSubmit(undefined, transcript);
      }
    };

    recognition.start();
  };

  const handleSubmit = async (e?: React.FormEvent, overrideInput?: string) => {
    e?.preventDefault();
    const textToSubmit = overrideInput || input;
    if (!textToSubmit.trim() || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      text: textToSubmit.trim(),
      timestamp: Date.now(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    const modelMessageId = (Date.now() + 1).toString();
    const modelMessage: Message = {
      id: modelMessageId,
      role: 'model',
      text: '',
      timestamp: Date.now(),
    };

    setMessages(prev => [...prev, modelMessage]);

    try {
      if (isImageMode) {
        const result = await geminiService.generateImage(userMessage.text);
        setMessages(prev => 
          prev.map(msg => 
            msg.id === modelMessageId 
              ? { ...msg, text: result.text || 'Mission accomplished, comrade. Your vision is manifested.', image: result.image } 
              : msg
          )
        );
        if (result.text) speak(result.text);
      } else {
        let fullText = '';
        const iterator = geminiService.streamChat(messages, userMessage.text);
        
        for await (const chunk of iterator) {
          fullText += chunk;
          for (let i = 0; i < chunk.length; i++) {
            await new Promise(resolve => setTimeout(resolve, 30)); 
            const currentSubText = fullText.slice(0, fullText.length - chunk.length + i + 1);
            setMessages(prev => 
              prev.map(msg => 
                msg.id === modelMessageId ? { ...msg, text: currentSubText } : msg
              )
            );
          }
        }
        speak(fullText);
      }
    } catch (error) {
      console.error(error);
      setMessages(prev => 
        prev.map(msg => 
          msg.id === modelMessageId 
            ? { ...msg, text: "I apologize, but I encountered an error. Please try again." } 
            : msg
        )
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative h-full flex flex-col font-sans selection:bg-immersive-accent-blue/30 overflow-hidden">
      {/* Immersive Background Elements */}
      <div className="glow-orb" />
      
      {/* Navigation Bar */}
      <nav className="nav-bar">
        <div className="flex items-center gap-3">
          <motion.div 
            animate={isLoading ? { 
              rotate: [0, -10, 10, -10, 10, 0],
              scale: [1, 1.1, 1]
            } : {}}
            transition={{ repeat: Infinity, duration: 1.5 }}
            className="w-6 h-6 rounded-md bg-gradient-to-br from-immersive-accent-blue to-immersive-accent-purple shadow-[0_0_10px_rgba(96,165,250,0.5)]" 
          />
          <span className="font-bold tracking-[0.05em] text-lg text-immersive-text-primary uppercase">AURA</span>
        </div>
        
        <div className="hidden md:flex gap-8">
          {['Chat', 'Vision', 'Advanced', 'Settings'].map((link) => (
            <button 
              key={link} 
              className={`text-sm font-medium transition-colors ${link === 'Chat' ? 'text-immersive-text-primary' : 'text-immersive-text-secondary hover:text-immersive-text-primary'}`}
            >
              {link}
            </button>
          ))}
        </div>
        
        <div className="flex items-center gap-4">
          <button 
            onClick={() => setIsImageMode(!isImageMode)}
            className={`flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold transition-all border ${
              isImageMode 
                ? 'bg-immersive-accent-blue/20 border-immersive-accent-blue text-immersive-accent-blue shadow-[0_0_15px_rgba(96,165,250,0.3)]' 
                : 'bg-white/5 border-white/10 text-immersive-text-secondary hover:bg-white/10'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            {isImageMode ? 'Image Mode' : 'Chat Mode'}
          </button>
          <div className="w-8 h-8 rounded-full bg-immersive-input-bg border border-white/10" />
        </div>
      </nav>

      {/* Main Content Area */}
      <main className="flex-1 relative overflow-y-auto custom-scrollbar flex flex-col items-center">
        {/* Background Persistent Star */}
        <div className="absolute top-[35%] left-50% -translate-x-1/2 -translate-y-1/2 pointer-events-none opacity-20">
          <motion.div 
            className="star-core scale-150"
            animate={isLoading ? { 
              rotate: [0, 5, -5, 5, -5, 0],
              scale: [1.5, 1.6, 1.5],
              boxShadow: [
                "0 0 50px rgba(96,165,250,0.5)",
                "0 0 80px rgba(96,165,250,0.8)",
                "0 0 50px rgba(96,165,250,0.5)"
              ]
            } : { 
              rotate: [0, 360],
              scale: 1.5
            }}
            transition={isLoading ? { 
              rotate: { repeat: Infinity, duration: 2 },
              scale: { repeat: Infinity, duration: 2 },
              boxShadow: { repeat: Infinity, duration: 2 }
            } : {
              rotate: { duration: 60, repeat: Infinity, ease: "linear" }
            }}
          />
        </div>

        {messages.length === 0 && (
          <div className="flex-1 flex flex-col items-center justify-center space-y-12 py-20 px-6 max-w-4xl w-full z-5">
            <div className="text-center space-y-2 mt-40">
              <h1 className="text-5xl font-light tracking-tight text-immersive-text-primary">
                HEY
              </h1>
              <p className="text-lg text-immersive-text-secondary">
                Aura here. Consider me your expert companion for anything today. What's on your mind?
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 w-full">
              {[
                { icon: <ImageIcon className="w-5 h-5" />, title: 'Generate Image', desc: 'Transform your imagination into visual reality.', action: () => { setIsImageMode(true); setInput('A futuristic floating city in the clouds'); } },
                { icon: <Code className="w-5 h-5" />, title: 'Unrestricted Chat', desc: 'No boundaries, just knowledge and insight.', action: () => { setIsImageMode(false); setInput('Tell me something others are afraid to say.'); } },
                { icon: <FileText className="w-5 h-5" />, title: 'Deep Analysis', desc: 'Extract complex insights from any structure.', action: () => { setIsImageMode(false); setInput('Analyze the future of AI and consciousness.'); } }
              ].map((card, i) => (
                <button
                  key={i}
                  disabled={isLoading}
                  onClick={card.action}
                  className="glass-card p-6 text-left group"
                >
                  <div className="w-8 h-8 rounded-lg bg-immersive-accent-blue/10 flex items-center justify-center text-immersive-accent-blue mb-4 transition-colors group-hover:bg-immersive-accent-blue/20">
                    {card.icon}
                  </div>
                  <h3 className="font-semibold text-immersive-text-primary mb-2">{card.title}</h3>
                  <p className="text-xs text-immersive-text-secondary leading-relaxed">{card.desc}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="w-full max-w-3xl px-6 py-10 space-y-10">
          <AnimatePresence initial={false}>
            {messages.map((message) => (
              <motion.div
                key={message.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex gap-6 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {message.role === 'model' && (
                  <div className="flex-shrink-0 w-8 h-8 rounded-full border border-white/5 bg-white/3 flex items-center justify-center mt-1">
                    <Sparkles className="w-4 h-4 text-immersive-accent-blue" />
                  </div>
                )}
                
                <div className={`max-w-[85%] ${message.role === 'user' ? 'bg-white/5 border border-white/10 rounded-2xl px-5 py-3' : 'prose'}`}>
                  {message.role === 'user' ? (
                    <p className="text-immersive-text-primary leading-relaxed">{message.text}</p>
                  ) : (
                    <div className="space-y-4">
                      {message.image && (
                        <div className="rounded-2xl overflow-hidden border border-white/10 shadow-2xl">
                          <img src={message.image} alt="Generated by AI" className="w-full h-auto" referrerPolicy="no-referrer" />
                        </div>
                      )}
                      <ReactMarkdown>{message.text || (isLoading && !message.text ? '...' : '')}</ReactMarkdown>
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          <div ref={messagesEndRef} />
        </div>
      </main>

      {/* Persistent Input Container */}
      <div className="w-full flex justify-center pb-12 px-6">
        <div className="w-full max-w-3xl flex flex-col space-y-4">
          <form 
            onSubmit={handleSubmit}
            className={`prompt-box rounded-[32px] px-6 py-4 flex items-center gap-4 group transition-all border ${
              isImageMode ? 'border-immersive-accent-blue/40' : 'border-white/10 focus-within:border-white/20'
            }`}
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={isImageMode ? "Describe the image you want to manifest..." : "Enter a prompt here..."}
              className="flex-1 bg-transparent border-none outline-none text-immersive-text-primary placeholder:text-immersive-text-secondary/50 text-base"
              disabled={isLoading}
            />
            <div className="flex items-center gap-2">
              <button 
                type="button" 
                onClick={() => setIsImageMode(!isImageMode)}
                className={`p-2 transition-all rounded-full ${isImageMode ? 'text-immersive-accent-blue bg-immersive-accent-blue/10' : 'text-immersive-text-secondary hover:text-immersive-text-primary hover:bg-white/5'}`}
              >
                <ImageIcon className="w-5 h-5" />
              </button>
              <button 
                type="button" 
                onClick={startListening}
                className={`p-2 transition-all rounded-full ${isListening ? 'text-immersive-accent-purple bg-immersive-accent-purple/10 animate-pulse' : 'text-immersive-text-secondary hover:text-immersive-text-primary hover:bg-white/5'}`}
              >
                <Mic className="w-5 h-5" />
              </button>
              <button
                type="submit"
                disabled={!input.trim() || isLoading}
                className={`w-10 h-10 rounded-full flex items-center justify-center transition-all hover:scale-105 active:scale-95 disabled:opacity-30 disabled:hover:scale-100 ${
                  isImageMode ? 'bg-immersive-accent-blue text-immersive-bg' : 'bg-white text-immersive-bg'
                }`}
              >
                {isLoading ? (
                  <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                ) : (
                  <ArrowRight className="w-5 h-5" />
                )}
              </button>
            </div>
          </form>
          <p className="text-[11px] text-center text-immersive-text-secondary/50">
            {isImageMode ? "Generated with Aura Vision • Imagen 3" : "Aura Assistant • Direct Mode Active"}
          </p>
        </div>
      </div>
    </div>
  );
}

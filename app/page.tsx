'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { useRAGKnowledgeBase } from '@/lib/ragKnowledgeBase'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Switch } from '@/components/ui/switch'
import { Loader2, Send, PanelLeftClose, PanelLeft, Plus, Upload, FileText, X, Trash2, MessageSquare, BookOpen, ChevronRight, AlertCircle, CheckCircle2 } from 'lucide-react'

// Constants
const AGENT_ID = '699c278ce413c889bdd195f9'
const RAG_ID = '699c2779e9e49857cb77dd08'
const STORAGE_KEY = 'docuchat_conversations'

// Types
interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  sources: string[]
  isClarification: boolean
  suggestedFollowups: string[]
  timestamp: number
}

interface Conversation {
  id: string
  title: string
  messages: ChatMessage[]
  createdAt: number
  updatedAt: number
}

// Utility: generate unique ID
function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 9)
}

// Markdown renderer
function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return (
            <h4 key={i} className="font-semibold text-sm mt-3 mb-1 text-foreground">
              {line.slice(4)}
            </h4>
          )
        if (line.startsWith('## '))
          return (
            <h3 key={i} className="font-semibold text-base mt-3 mb-1 text-foreground">
              {line.slice(3)}
            </h3>
          )
        if (line.startsWith('# '))
          return (
            <h2 key={i} className="font-bold text-lg mt-4 mb-2 text-foreground">
              {line.slice(2)}
            </h2>
          )
        if (line.startsWith('- ') || line.startsWith('* '))
          return (
            <li key={i} className="ml-4 list-disc text-sm text-foreground/90">
              {formatInline(line.slice(2))}
            </li>
          )
        if (/^\d+\.\s/.test(line))
          return (
            <li key={i} className="ml-4 list-decimal text-sm text-foreground/90">
              {formatInline(line.replace(/^\d+\.\s/, ''))}
            </li>
          )
        if (!line.trim()) return <div key={i} className="h-1" />
        return (
          <p key={i} className="text-sm text-foreground/90 leading-relaxed">
            {formatInline(line)}
          </p>
        )
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold text-foreground">
        {part}
      </strong>
    ) : (
      part
    )
  )
}

// ErrorBoundary
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground text-sm"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// Suggested prompts for welcome screen
const SUGGESTED_PROMPTS = [
  {
    title: 'Summarize the latest policy update',
    description: 'Get a concise overview of recent policy changes',
    icon: FileText,
  },
  {
    title: 'What are the key compliance requirements?',
    description: 'Review compliance standards and regulations',
    icon: AlertCircle,
  },
  {
    title: 'Explain the onboarding process',
    description: 'Step-by-step guide for new team members',
    icon: BookOpen,
  },
  {
    title: 'Find details about employee benefits',
    description: 'Explore available benefits and programs',
    icon: CheckCircle2,
  },
]

// Sample data for the demo toggle
const SAMPLE_CONVERSATIONS: Conversation[] = [
  {
    id: 'sample-1',
    title: 'Policy update summary',
    messages: [
      {
        id: 's1m1',
        role: 'user',
        content: 'Summarize the latest policy update',
        sources: [],
        isClarification: false,
        suggestedFollowups: [],
        timestamp: Date.now() - 3600000,
      },
      {
        id: 's1m2',
        role: 'assistant',
        content: '## Latest Policy Update Summary\n\nThe most recent policy update (effective January 2025) includes several key changes:\n\n- **Remote Work Policy**: Employees can now work remotely up to 3 days per week, up from the previous 2-day limit\n- **Travel Expense Limits**: Daily meal allowances increased from $50 to $65 for domestic travel\n- **Data Security**: New mandatory encryption requirements for all portable devices\n- **Leave Policy**: Introduction of 5 days of mental health leave per year\n\nAll employees must acknowledge these changes through the HR portal by the end of the month.',
        sources: ['company_policy_2025.pdf', 'hr_updates_memo.docx'],
        isClarification: false,
        suggestedFollowups: [
          'What are the details of the new remote work policy?',
          'How do I acknowledge the policy changes?',
          'What are the data security requirements?',
        ],
        timestamp: Date.now() - 3590000,
      },
    ],
    createdAt: Date.now() - 3600000,
    updatedAt: Date.now() - 3590000,
  },
  {
    id: 'sample-2',
    title: 'Compliance requirements overview',
    messages: [
      {
        id: 's2m1',
        role: 'user',
        content: 'What are the key compliance requirements?',
        sources: [],
        isClarification: false,
        suggestedFollowups: [],
        timestamp: Date.now() - 7200000,
      },
      {
        id: 's2m2',
        role: 'assistant',
        content: '## Key Compliance Requirements\n\nHere are the primary compliance requirements your organization must adhere to:\n\n### Data Protection\n- GDPR compliance for EU customer data\n- SOC 2 Type II certification maintained annually\n- Regular penetration testing (quarterly)\n\n### Financial Reporting\n- Quarterly financial audits\n- Annual SOX compliance review\n- Real-time transaction monitoring\n\n### Employee Training\n- Annual compliance training completion (100% participation required)\n- Anti-harassment certification every 2 years\n- Security awareness training quarterly\n\nAll departments must submit compliance reports by the 15th of each quarter.',
        sources: ['compliance_handbook_v3.pdf', 'regulatory_framework.pdf'],
        isClarification: false,
        suggestedFollowups: [
          'When is the next compliance audit?',
          'How do I complete the annual training?',
          'What are the penalties for non-compliance?',
        ],
        timestamp: Date.now() - 7190000,
      },
    ],
    createdAt: Date.now() - 7200000,
    updatedAt: Date.now() - 7190000,
  },
  {
    id: 'sample-3',
    title: 'Employee benefits inquiry',
    messages: [
      {
        id: 's3m1',
        role: 'user',
        content: 'Find details about employee benefits',
        sources: [],
        isClarification: false,
        suggestedFollowups: [],
        timestamp: Date.now() - 86400000,
      },
      {
        id: 's3m2',
        role: 'assistant',
        content: 'I want to make sure I provide you with the most relevant information. Could you clarify which area of employee benefits you are interested in?\n\n- **Health & Insurance** (medical, dental, vision)\n- **Retirement Plans** (401k, pension options)\n- **Paid Time Off** (vacation, sick leave, parental leave)\n- **Professional Development** (tuition reimbursement, conferences)\n- **Wellness Programs** (gym membership, mental health support)',
        sources: [],
        isClarification: true,
        suggestedFollowups: [
          'Tell me about health insurance options',
          'What retirement plans are available?',
          'How much paid time off do I get?',
        ],
        timestamp: Date.now() - 86390000,
      },
    ],
    createdAt: Date.now() - 86400000,
    updatedAt: Date.now() - 86390000,
  },
]

// Typing indicator component
function TypingIndicator() {
  return (
    <div className="flex items-start gap-3 px-4 py-3">
      <div className="w-8 h-8 bg-accent flex items-center justify-center flex-shrink-0">
        <FileText className="w-4 h-4 text-muted-foreground" />
      </div>
      <div className="bg-card border border-border px-4 py-3">
        <div className="flex items-center gap-1.5">
          <div className="w-2 h-2 bg-muted-foreground/60 rounded-full animate-bounce" />
          <div className="w-2 h-2 bg-muted-foreground/60 rounded-full animate-bounce" style={{ animationDelay: '0.15s' }} />
          <div className="w-2 h-2 bg-muted-foreground/60 rounded-full animate-bounce" style={{ animationDelay: '0.3s' }} />
        </div>
      </div>
    </div>
  )
}

// Chat message bubble
function ChatBubble({
  message,
  onFollowupClick,
}: {
  message: ChatMessage
  onFollowupClick: (text: string) => void
}) {
  const isUser = message.role === 'user'
  const sources = Array.isArray(message?.sources) ? message.sources : []
  const followups = Array.isArray(message?.suggestedFollowups) ? message.suggestedFollowups : []

  if (isUser) {
    return (
      <div className="flex justify-end px-4 py-2">
        <div className="max-w-[75%] bg-[hsl(212,96%,57%)] text-white px-4 py-3">
          <p className="text-sm leading-relaxed">{message.content ?? ''}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex items-start gap-3 px-4 py-2">
      <div className="w-8 h-8 bg-accent flex items-center justify-center flex-shrink-0 mt-0.5">
        <FileText className="w-4 h-4 text-muted-foreground" />
      </div>
      <div className="max-w-[80%] space-y-2">
        {message.isClarification && (
          <div className="flex items-center gap-1.5 mb-1">
            <AlertCircle className="w-3.5 h-3.5 text-[hsl(212,96%,57%)]" />
            <span className="text-xs text-[hsl(212,96%,57%)] font-medium">Clarification needed</span>
          </div>
        )}
        <div className="bg-card border border-border px-4 py-3">
          {renderMarkdown(message.content ?? '')}
        </div>
        {sources.length > 0 && (
          <div className="flex flex-wrap gap-1.5 px-1">
            {sources.map((source, idx) => (
              <Badge key={idx} variant="secondary" className="text-[10px] px-2 py-0.5 font-normal bg-accent border-border">
                <FileText className="w-3 h-3 mr-1 opacity-60" />
                {source}
              </Badge>
            ))}
          </div>
        )}
        {followups.length > 0 && (
          <div className="flex flex-wrap gap-1.5 px-1 pt-1">
            {followups.map((followup, idx) => (
              <button
                key={idx}
                onClick={() => onFollowupClick(followup)}
                className="text-xs px-3 py-1.5 border border-border bg-background text-muted-foreground hover:text-foreground hover:border-[hsl(212,96%,57%)] transition-colors text-left"
              >
                <span className="flex items-center gap-1.5">
                  <ChevronRight className="w-3 h-3 flex-shrink-0 opacity-50" />
                  {followup}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// Welcome screen component
function WelcomeScreen({ onPromptClick }: { onPromptClick: (text: string) => void }) {
  return (
    <div className="flex-1 flex items-center justify-center px-6">
      <div className="max-w-xl w-full text-center space-y-8">
        <div className="space-y-3">
          <div className="w-16 h-16 bg-accent border border-border mx-auto flex items-center justify-center">
            <FileText className="w-8 h-8 text-muted-foreground" />
          </div>
          <h1 className="text-2xl font-bold text-foreground font-sans">How can I help you today?</h1>
          <p className="text-sm text-muted-foreground">Ask questions about your documents. I will search the knowledge base and provide cited answers.</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {SUGGESTED_PROMPTS.map((prompt, idx) => {
            const Icon = prompt.icon
            return (
              <button
                key={idx}
                onClick={() => onPromptClick(prompt.title)}
                className="text-left p-4 border border-border bg-card hover:bg-accent transition-colors group"
              >
                <div className="flex items-start gap-3">
                  <Icon className="w-5 h-5 text-muted-foreground group-hover:text-[hsl(212,96%,57%)] transition-colors flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-foreground">{prompt.title}</p>
                    <p className="text-xs text-muted-foreground mt-1">{prompt.description}</p>
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

// Knowledge base upload panel
function KBUploadPanel({
  isOpen,
  onClose,
}: {
  isOpen: boolean
  onClose: () => void
}) {
  const { documents, loading, error, fetchDocuments, uploadDocument, removeDocuments } = useRAGKnowledgeBase()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [uploadStatus, setUploadStatus] = useState<string | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [initialLoaded, setInitialLoaded] = useState(false)

  useEffect(() => {
    if (isOpen && !initialLoaded) {
      fetchDocuments(RAG_ID)
      setInitialLoaded(true)
    }
  }, [isOpen, initialLoaded, fetchDocuments])

  const handleFileUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setIsUploading(true)
    setUploadError(null)
    setUploadStatus(`Uploading ${file.name}...`)

    const result = await uploadDocument(RAG_ID, file)

    if (result.success) {
      setUploadStatus(`${file.name} uploaded successfully`)
      setTimeout(() => setUploadStatus(null), 3000)
    } else {
      setUploadError(result.error ?? 'Upload failed')
      setUploadStatus(null)
    }
    setIsUploading(false)

    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }, [uploadDocument])

  const handleDelete = useCallback(async (fileName: string) => {
    await removeDocuments(RAG_ID, [fileName])
  }, [removeDocuments])

  if (!isOpen) return null

  const docList = Array.isArray(documents) ? documents : []

  return (
    <div className="absolute inset-0 z-20 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-card border border-border w-full max-w-lg max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <h2 className="text-sm font-semibold text-foreground">Knowledge Base</h2>
          <Button variant="ghost" size="icon" onClick={onClose} className="h-8 w-8">
            <X className="w-4 h-4" />
          </Button>
        </div>

        <div className="p-4 space-y-4 flex-1 overflow-y-auto">
          <div className="border border-dashed border-border p-4 text-center">
            <Upload className="w-6 h-6 text-muted-foreground mx-auto mb-2" />
            <p className="text-xs text-muted-foreground mb-3">Upload PDF, DOCX, or TXT files</p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt"
              onChange={handleFileUpload}
              className="hidden"
            />
            <Button
              variant="secondary"
              size="sm"
              disabled={isUploading}
              onClick={() => fileInputRef.current?.click()}
              className="text-xs"
            >
              {isUploading ? (
                <>
                  <Loader2 className="w-3 h-3 mr-1.5 animate-spin" />
                  Uploading...
                </>
              ) : (
                <>
                  <Upload className="w-3 h-3 mr-1.5" />
                  Choose File
                </>
              )}
            </Button>
          </div>

          {uploadStatus && (
            <div className="flex items-center gap-2 text-xs text-[hsl(212,96%,57%)] bg-accent px-3 py-2 border border-border">
              <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
              {uploadStatus}
            </div>
          )}

          {(uploadError ?? error) && (
            <div className="flex items-center gap-2 text-xs text-destructive bg-destructive/10 px-3 py-2 border border-destructive/20">
              <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
              {uploadError ?? error}
            </div>
          )}

          <div>
            <p className="text-xs text-muted-foreground mb-2 font-medium">Documents ({docList.length})</p>
            {loading && !isUploading ? (
              <div className="flex items-center gap-2 text-xs text-muted-foreground py-4 justify-center">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Loading documents...
              </div>
            ) : docList.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">No documents uploaded yet</p>
            ) : (
              <div className="space-y-1">
                {docList.map((doc, idx) => (
                  <div key={doc?.id ?? idx} className="flex items-center justify-between px-3 py-2 bg-background border border-border">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                      <span className="text-xs text-foreground truncate">{doc?.fileName ?? 'Unknown'}</span>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 flex-shrink-0"
                      onClick={() => doc?.fileName && handleDelete(doc.fileName)}
                    >
                      <Trash2 className="w-3 h-3 text-muted-foreground hover:text-destructive" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// Sidebar component
function Sidebar({
  isOpen,
  conversations,
  activeConversationId,
  onNewChat,
  onSelectConversation,
  onDeleteConversation,
  onToggle,
  onOpenKB,
}: {
  isOpen: boolean
  conversations: Conversation[]
  activeConversationId: string | null
  onNewChat: () => void
  onSelectConversation: (id: string) => void
  onDeleteConversation: (id: string) => void
  onToggle: () => void
  onOpenKB: () => void
}) {
  const sortedConversations = [...conversations].sort((a, b) => b.updatedAt - a.updatedAt)

  return (
    <>
      {isOpen && (
        <div className="fixed inset-0 z-10 bg-black/30 md:hidden" onClick={onToggle} />
      )}
      <div
        className={`fixed md:relative z-20 h-full flex flex-col bg-[hsl(222,47%,6%)] border-r border-[hsl(217,33%,15%)] transition-all duration-200 ${isOpen ? 'w-72' : 'w-0 overflow-hidden border-r-0'}`}
      >
        <div className="flex items-center gap-2 p-3 border-b border-[hsl(217,33%,15%)]">
          <Button variant="ghost" size="icon" onClick={onToggle} className="h-8 w-8 flex-shrink-0">
            <PanelLeftClose className="w-4 h-4" />
          </Button>
          <Button variant="secondary" className="flex-1 h-8 text-xs justify-start gap-2" onClick={onNewChat}>
            <Plus className="w-3.5 h-3.5" />
            New Chat
          </Button>
        </div>

        <ScrollArea className="flex-1">
          <div className="p-2 space-y-0.5">
            {sortedConversations.length === 0 ? (
              <p className="text-xs text-muted-foreground px-3 py-4 text-center">No conversations yet</p>
            ) : (
              sortedConversations.map((conv) => (
                <div
                  key={conv.id}
                  className={`group flex items-center gap-2 px-3 py-2.5 cursor-pointer transition-colors ${conv.id === activeConversationId ? 'bg-[hsl(217,33%,15%)] text-foreground' : 'text-muted-foreground hover:text-foreground hover:bg-[hsl(217,33%,15%)]/50'}`}
                  onClick={() => onSelectConversation(conv.id)}
                >
                  <MessageSquare className="w-3.5 h-3.5 flex-shrink-0 opacity-50" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium truncate">{conv.title}</p>
                    <p className="text-[10px] opacity-50 mt-0.5">
                      {new Date(conv.updatedAt).toLocaleDateString()}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
                    onClick={(e) => {
                      e.stopPropagation()
                      onDeleteConversation(conv.id)
                    }}
                  >
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </div>
              ))
            )}
          </div>
        </ScrollArea>

        <div className="p-3 border-t border-[hsl(217,33%,15%)] space-y-2">
          <Button
            variant="ghost"
            className="w-full h-8 text-xs justify-start gap-2 text-muted-foreground hover:text-foreground"
            onClick={onOpenKB}
          >
            <Upload className="w-3.5 h-3.5" />
            Knowledge Base
          </Button>
          <div className="px-2">
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-emerald-500" />
              <span className="text-[10px] text-muted-foreground">DocuChat Agent</span>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

// Main Page
export default function Page() {
  // Conversation state
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null)
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  // UI state
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [kbOpen, setKbOpen] = useState(false)
  const [sampleDataOn, setSampleDataOn] = useState(false)
  const [mounted, setMounted] = useState(false)

  // Refs
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Load from localStorage
  useEffect(() => {
    setMounted(true)
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) {
        const parsed = JSON.parse(stored)
        if (Array.isArray(parsed)) {
          setConversations(parsed)
        }
      }
    } catch {
      // ignore parse errors
    }
  }, [])

  // Save to localStorage
  useEffect(() => {
    if (mounted && !sampleDataOn) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations))
      } catch {
        // ignore storage errors
      }
    }
  }, [conversations, mounted, sampleDataOn])

  // Auto scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [conversations, activeConversationId, isLoading])

  // Detect wide screens for sidebar default
  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth >= 768) {
      setSidebarOpen(true)
    }
  }, [])

  // Get active conversation
  const displayConversations = sampleDataOn ? SAMPLE_CONVERSATIONS : conversations
  const activeConversation = displayConversations.find((c) => c.id === activeConversationId) ?? null
  const activeMessages = Array.isArray(activeConversation?.messages) ? activeConversation.messages : []

  // Create new conversation
  const createNewConversation = useCallback(
    (firstMessage: string): Conversation => {
      const title = firstMessage.length > 50 ? firstMessage.slice(0, 50) + '...' : firstMessage
      const now = Date.now()
      return {
        id: generateId(),
        title,
        messages: [],
        createdAt: now,
        updatedAt: now,
      }
    },
    []
  )

  // Send message
  const sendMessage = useCallback(
    async (messageText: string) => {
      if (!messageText.trim() || isLoading || sampleDataOn) return

      const trimmed = messageText.trim()
      let currentConvId = activeConversationId
      let updatedConversations = [...conversations]

      // Create new conversation if needed
      if (!currentConvId) {
        const newConv = createNewConversation(trimmed)
        currentConvId = newConv.id
        updatedConversations = [newConv, ...updatedConversations]
        setActiveConversationId(currentConvId)
      }

      // Add user message
      const userMsg: ChatMessage = {
        id: generateId(),
        role: 'user',
        content: trimmed,
        sources: [],
        isClarification: false,
        suggestedFollowups: [],
        timestamp: Date.now(),
      }

      updatedConversations = updatedConversations.map((conv) => {
        if (conv.id === currentConvId) {
          return {
            ...conv,
            messages: [...conv.messages, userMsg],
            updatedAt: Date.now(),
          }
        }
        return conv
      })
      setConversations(updatedConversations)
      setInputValue('')
      setIsLoading(true)
      setActiveAgentId(AGENT_ID)

      try {
        // Build context with history
        const existingConv = updatedConversations.find((c) => c.id === currentConvId)
        const existingMessages = Array.isArray(existingConv?.messages) ? existingConv.messages : []
        let contextMsg = trimmed
        if (existingMessages.length > 1) {
          const historyLines = existingMessages.slice(0, -1).map((msg) => {
            const prefix = msg.role === 'user' ? 'User' : 'Assistant'
            return `${prefix}: ${msg.content}`
          })
          historyLines.push(`User: ${trimmed}`)
          contextMsg = historyLines.join('\n')
        }

        const result = await callAIAgent(contextMsg, AGENT_ID)

        // Parse response
        let answer = ''
        let sources: string[] = []
        let isClarification = false
        let suggestedFollowups: string[] = []

        if (result.success) {
          const rawResult = result?.response?.result
          let parsed = rawResult
          if (typeof rawResult === 'string') {
            try {
              parsed = JSON.parse(rawResult)
            } catch {
              parsed = { answer: rawResult, sources: [], is_clarification: false, suggested_followups: [] }
            }
          }
          answer = parsed?.answer ?? parsed?.text ?? parsed?.message ?? ''
          if (!answer && typeof parsed === 'string') {
            answer = parsed
          }
          if (!answer && result?.response?.message) {
            answer = result.response.message
          }
          sources = Array.isArray(parsed?.sources) ? parsed.sources : []
          isClarification = parsed?.is_clarification === true
          suggestedFollowups = Array.isArray(parsed?.suggested_followups) ? parsed.suggested_followups : []
        } else {
          answer = result?.error ?? 'Sorry, I encountered an error processing your request. Please try again.'
        }

        const assistantMsg: ChatMessage = {
          id: generateId(),
          role: 'assistant',
          content: answer,
          sources,
          isClarification,
          suggestedFollowups,
          timestamp: Date.now(),
        }

        setConversations((prev) =>
          prev.map((conv) => {
            if (conv.id === currentConvId) {
              return {
                ...conv,
                messages: [...conv.messages, assistantMsg],
                updatedAt: Date.now(),
              }
            }
            return conv
          })
        )
      } catch {
        const errorMsg: ChatMessage = {
          id: generateId(),
          role: 'assistant',
          content: 'Sorry, something went wrong. Please try again.',
          sources: [],
          isClarification: false,
          suggestedFollowups: [],
          timestamp: Date.now(),
        }
        setConversations((prev) =>
          prev.map((conv) => {
            if (conv.id === currentConvId) {
              return {
                ...conv,
                messages: [...conv.messages, errorMsg],
                updatedAt: Date.now(),
              }
            }
            return conv
          })
        )
      } finally {
        setIsLoading(false)
        setActiveAgentId(null)
      }
    },
    [isLoading, activeConversationId, conversations, createNewConversation, sampleDataOn]
  )

  // Handle Enter key
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        sendMessage(inputValue)
      }
    },
    [inputValue, sendMessage]
  )

  // New chat handler
  const handleNewChat = useCallback(() => {
    setActiveConversationId(null)
    setInputValue('')
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setSidebarOpen(false)
    }
  }, [])

  // Select conversation
  const handleSelectConversation = useCallback(
    (id: string) => {
      setActiveConversationId(id)
      if (typeof window !== 'undefined' && window.innerWidth < 768) {
        setSidebarOpen(false)
      }
    },
    []
  )

  // Delete conversation
  const handleDeleteConversation = useCallback(
    (id: string) => {
      setConversations((prev) => prev.filter((c) => c.id !== id))
      if (activeConversationId === id) {
        setActiveConversationId(null)
      }
    },
    [activeConversationId]
  )

  // Handle sample data toggle
  const handleSampleToggle = useCallback((checked: boolean) => {
    setSampleDataOn(checked)
    if (checked) {
      setActiveConversationId('sample-1')
    } else {
      setActiveConversationId(null)
    }
  }, [])

  // Handle suggested prompt or followup click
  const handlePromptClick = useCallback(
    (text: string) => {
      if (sampleDataOn) return
      setInputValue(text)
      setTimeout(() => {
        sendMessage(text)
      }, 50)
    },
    [sendMessage, sampleDataOn]
  )

  if (!mounted) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-muted-foreground animate-spin" />
      </div>
    )
  }

  return (
    <ErrorBoundary>
      <div className="h-screen flex bg-background text-foreground font-sans overflow-hidden relative">
        {/* Sidebar */}
        <Sidebar
          isOpen={sidebarOpen}
          conversations={displayConversations}
          activeConversationId={activeConversationId}
          onNewChat={handleNewChat}
          onSelectConversation={handleSelectConversation}
          onDeleteConversation={handleDeleteConversation}
          onToggle={() => setSidebarOpen(!sidebarOpen)}
          onOpenKB={() => setKbOpen(true)}
        />

        {/* Main Chat Area */}
        <div className="flex-1 flex flex-col min-w-0 relative">
          {/* Top bar */}
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-border bg-background">
            <div className="flex items-center gap-2">
              {!sidebarOpen && (
                <Button variant="ghost" size="icon" onClick={() => setSidebarOpen(true)} className="h-8 w-8">
                  <PanelLeft className="w-4 h-4" />
                </Button>
              )}
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-muted-foreground" />
                <span className="text-sm font-semibold text-foreground">DocuChat</span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {activeAgentId && (
                <div className="flex items-center gap-1.5">
                  <Loader2 className="w-3 h-3 animate-spin text-[hsl(212,96%,57%)]" />
                  <span className="text-[10px] text-muted-foreground">Processing</span>
                </div>
              )}
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-muted-foreground">Sample Data</span>
                <Switch checked={sampleDataOn} onCheckedChange={handleSampleToggle} />
              </div>
            </div>
          </div>

          {/* Chat content */}
          <div className="flex-1 overflow-y-auto">
            {activeConversation === null ? (
              <WelcomeScreen onPromptClick={handlePromptClick} />
            ) : (
              <div className="py-4 space-y-1">
                {activeMessages.map((msg) => (
                  <ChatBubble
                    key={msg.id}
                    message={msg}
                    onFollowupClick={handlePromptClick}
                  />
                ))}
                {isLoading && <TypingIndicator />}
                <div ref={messagesEndRef} />
              </div>
            )}
            {activeConversation !== null && activeMessages.length === 0 && !isLoading && (
              <div className="flex items-center justify-center h-full">
                <p className="text-sm text-muted-foreground">Start typing to begin the conversation</p>
              </div>
            )}
          </div>

          {/* Input bar */}
          <div className="border-t border-border bg-background p-3">
            <div className="flex items-center gap-2 max-w-3xl mx-auto">
              <div className="flex-1 relative">
                <input
                  ref={inputRef}
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={handleKeyDown}
                  disabled={isLoading || sampleDataOn}
                  placeholder={sampleDataOn ? 'Disable sample data to chat...' : 'Ask a question about your documents...'}
                  className="w-full h-10 px-4 text-sm bg-[hsl(217,33%,22%)] border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[hsl(212,96%,57%)] transition-colors disabled:opacity-50"
                />
              </div>
              <Button
                size="icon"
                disabled={isLoading || !inputValue.trim() || sampleDataOn}
                onClick={() => sendMessage(inputValue)}
                className="h-10 w-10 bg-[hsl(212,96%,57%)] text-white hover:bg-[hsl(212,96%,50%)] border-0 flex-shrink-0"
              >
                {isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </Button>
            </div>
          </div>

          {/* Agent status bar */}
          <div className="border-t border-border bg-card px-4 py-1.5 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1.5">
                <div className={`w-1.5 h-1.5 rounded-full ${activeAgentId ? 'bg-[hsl(212,96%,57%)] animate-pulse' : 'bg-emerald-500'}`} />
                <span className="text-[10px] text-muted-foreground font-mono">DocuChat Agent</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span className="text-[10px] text-muted-foreground font-mono">Knowledge Base</span>
              </div>
            </div>
            <span className="text-[10px] text-muted-foreground/50 font-mono">ID: {AGENT_ID.slice(0, 8)}...</span>
          </div>
        </div>

        {/* Knowledge Base Upload Panel */}
        <KBUploadPanel isOpen={kbOpen} onClose={() => setKbOpen(false)} />
      </div>
    </ErrorBoundary>
  )
}

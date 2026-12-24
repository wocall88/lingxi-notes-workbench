/* 灵犀笔记 · single-file workbench client */
window.__ModuleLoader__.load({
  id: 'lingxi-notes-workbench',
  factory: (require) => {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useRef, useMemo, useCallback } = React

    const API = '/api/lingxi-notes'
    const EMPTY_EDITOR = { title: '', content: '', categoryId: '' }

    const CSS = `
.lx-root{position:relative;display:flex;flex-direction:column;width:100%;height:100%;min-width:0;min-height:0;box-sizing:border-box;overflow:hidden;container-type:inline-size;background:var(--dsw-alias-bg-base,#fff);color:var(--dsw-alias-label-primary,#1f2328);font-size:13px;line-height:1.5}
.lx-root *{box-sizing:border-box}
.lx-fatal{align-items:center;justify-content:center;padding:24px;background:var(--dsw-alias-bg-base,#fff)}
.lx-fatal-card{max-width:520px;width:100%;border:1px solid var(--dsw-alias-border-l1,#e3e5e8);border-radius:12px;padding:20px 22px;display:flex;flex-direction:column;gap:10px;box-shadow:0 6px 24px rgba(0,0,0,.06)}
.lx-fatal-card h2{margin:0;font-size:16px}
.lx-fatal-card p{margin:0;font-size:12.5px;line-height:1.7;color:var(--dsw-alias-label-secondary,#667085);overflow-wrap:anywhere}
.lx-fatal-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}
.lx-toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:10px 14px;border-bottom:1px solid var(--dsw-alias-border-l1,#e3e5e8);flex:none;min-width:0}
.lx-brand{display:flex;align-items:baseline;gap:8px;min-width:0;margin-right:6px}
.lx-brand strong{font-size:16px;letter-spacing:1px;white-space:nowrap}
.lx-brand small{color:var(--dsw-alias-label-secondary,#667085);font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lx-actions{display:flex;flex-wrap:wrap;gap:6px;margin-left:auto;align-items:center}
.lx-btn{appearance:none;border:1px solid var(--dsw-alias-border-l1,#d9dde3);background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,#1f2328);border-radius:8px;padding:6px 11px;font-size:12.5px;line-height:1.2;cursor:pointer;white-space:nowrap;flex:none;display:inline-flex;align-items:center;gap:5px;font-family:inherit}
.lx-btn:hover{background:var(--dsw-alias-bg-layer-2,#f4f5f7)}
.lx-btn.primary{background:var(--dsw-alias-brand-primary,#2f6feb);border-color:var(--dsw-alias-brand-primary,#2f6feb);color:var(--dsw-alias-bg-base,#fff)}
.lx-btn.danger{color:var(--dsw-alias-state-error-primary,#d92d20)}
.lx-btn.small{padding:4px 8px;font-size:12px}
.lx-btn:disabled{opacity:.55;cursor:default}
.lx-main{flex:1;min-height:0;min-width:0;display:grid;grid-template-columns:minmax(230px,300px) minmax(0,1fr)}
.lx-side{display:flex;flex-direction:column;min-height:0;min-width:0;border-right:1px solid var(--dsw-alias-border-l1,#e3e5e8);background:var(--dsw-alias-bg-layer-1,#fff)}
.lx-side-head{padding:10px 12px;display:flex;flex-direction:column;gap:8px;border-bottom:1px solid var(--dsw-alias-border-l1,#e3e5e8);flex:none}
.lx-filter-row{display:flex;gap:6px;min-width:0}
.lx-search,.lx-input,.lx-select,.lx-textarea{width:100%;min-width:0;border:1px solid var(--dsw-alias-border-l1,#d9dde3);background:var(--dsw-alias-bg-base,#fff);color:var(--dsw-alias-label-primary,#1f2328);border-radius:8px;padding:6px 9px;font-size:12.5px;font-family:inherit;outline:none}
.lx-search:focus,.lx-input:focus,.lx-select:focus,.lx-textarea:focus{border-color:var(--dsw-alias-brand-primary,#2f6feb)}
.lx-select{flex:1;cursor:pointer}
.lx-select.small{width:auto;flex:none;padding:4px 7px;font-size:12px}
.lx-textarea{resize:vertical;min-height:54px}
.lx-note-list{flex:1;min-height:0;overflow-y:auto;padding:6px;display:flex;flex-direction:column;gap:4px}
.lx-note-item{display:block;width:100%;text-align:left;border:1px solid transparent;background:transparent;border-radius:9px;padding:8px 9px;cursor:pointer;color:inherit;font-family:inherit}
.lx-note-item:hover{background:var(--dsw-alias-bg-layer-2,#f4f5f7)}
.lx-note-item.active{background:var(--dsw-alias-bg-layer-2,#f4f5f7);border-color:var(--dsw-alias-border-l2,#b9c0c9)}
.lx-note-title{font-weight:600;font-size:13px;overflow-wrap:anywhere;word-break:break-word}
.lx-note-meta{display:flex;gap:6px;flex-wrap:wrap;align-items:center;font-size:11px;color:var(--dsw-alias-label-secondary,#667085);margin-top:3px}
.lx-tag{display:inline-block;background:var(--dsw-alias-bg-base,#fff);border:1px solid var(--dsw-alias-border-l1,#e3e5e8);border-radius:4px;padding:0 5px;font-size:10.5px;max-width:100%;overflow-wrap:anywhere}
.lx-snippet{color:var(--dsw-alias-label-secondary,#667085);font-size:11.5px;margin-top:3px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere;word-break:break-word}
.lx-editor{display:flex;flex-direction:column;min-width:0;min-height:0;background:var(--dsw-alias-bg-base,#fff)}
.lx-editor-head{padding:12px 16px 8px;display:flex;flex-direction:column;gap:6px;flex:none}
.lx-title-input{width:100%;min-width:0;border:none;outline:none;background:transparent;color:var(--dsw-alias-label-primary,#1f2328);font-size:20px;font-weight:650;padding:2px 0;font-family:inherit}
.lx-editor-meta{display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:11.5px;color:var(--dsw-alias-label-secondary,#667085);min-width:0}
.lx-linked{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;padding:0 16px 8px;font-size:11.5px;color:var(--dsw-alias-label-secondary,#667085);flex:none;min-width:0}
.lx-linked-label{font-weight:600;white-space:nowrap}
.lx-linked-item{display:flex;flex-wrap:wrap;align-items:center;gap:6px;min-width:0;max-width:100%}
.lx-linked-item strong{font-weight:600;color:var(--dsw-alias-label-primary,#1f2328);overflow-wrap:anywhere;min-width:0;max-width:220px}
.lx-linked-item audio{height:30px;max-width:100%}
.lx-linked-link{appearance:none;border:1px solid var(--dsw-alias-border-l1,#d9dde3);background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-brand-primary,#2f6feb);border-radius:6px;padding:2px 7px;font-size:11.5px;cursor:pointer;font-family:inherit;max-width:100%;overflow-wrap:anywhere;text-align:left}
.lx-linked-link:hover{background:var(--dsw-alias-bg-layer-2,#f4f5f7)}
.lx-content{flex:1;min-height:0;width:100%;resize:none;border:none;outline:none;background:transparent;color:var(--dsw-alias-label-primary,#1f2328);padding:6px 16px 18px;font-family:inherit;font-size:13.5px;line-height:1.75;overflow-wrap:anywhere;white-space:pre-wrap}
.lx-preview{flex:1;min-height:0;width:100%;overflow-y:auto;padding:6px 16px 18px;font-size:13.5px;line-height:1.75;overflow-wrap:anywhere;word-break:break-word}
.lx-preview-line{min-height:1.6em;white-space:pre-wrap}
.lx-inline-rec-link{appearance:none;border:none;background:transparent;color:var(--dsw-alias-brand-primary,#2f6feb);cursor:pointer;padding:0;font:inherit;text-decoration:underline;text-underline-offset:2px;font-family:inherit}
.lx-preview a{color:var(--dsw-alias-brand-primary,#2f6feb)}
.lx-empty{padding:24px 16px;color:var(--dsw-alias-label-secondary,#667085);text-align:center;font-size:12.5px;overflow-wrap:anywhere}
.lx-empty.small{padding:14px 8px;font-size:12px}
.lx-hint{font-size:11.5px;color:var(--dsw-alias-label-secondary,#667085);line-height:1.55;overflow-wrap:anywhere}
.lx-hint.warn{color:var(--dsw-alias-state-warn-primary,#b54708)}
.lx-error{font-size:12px;color:var(--dsw-alias-state-error-primary,#b42318);background:var(--dsw-alias-bg-layer-1,#fff);border:1px solid var(--dsw-alias-state-error-primary,#f3b4ae);border-radius:8px;padding:7px 9px;overflow-wrap:anywhere}
.lx-panel-head{display:flex;align-items:center;gap:8px;padding:9px 12px;border-bottom:1px solid var(--dsw-alias-border-l1,#e3e5e8);flex:none;cursor:move;user-select:none}
.lx-panel-head strong{font-size:13px;white-space:nowrap}
.lx-panel-head-actions{margin-left:auto;display:flex;gap:6px;flex:none}
.lx-rec{position:absolute;left:14px;bottom:14px;width:min(400px,calc(100% - 28px));height:min(560px,calc(100% - 74px));max-height:min(580px,calc(100% - 74px));display:flex;flex-direction:column;background:var(--dsw-alias-bg-overlay,#fff);border:1px solid var(--dsw-alias-border-l1,#d9dde3);border-radius:14px;box-shadow:0 12px 34px rgba(0,0,0,.24);z-index:19;overflow:hidden}
.lx-rec-body{flex:1;min-height:0;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:12px}
.lx-rec-current{display:flex;flex-direction:column;gap:8px;border:1px solid var(--dsw-alias-border-l1,#e3e5e8);border-radius:10px;padding:10px;background:var(--dsw-alias-bg-layer-1,#fff)}
.lx-rec-head-row{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center;min-width:0}
.lx-rec-head-row strong{font-size:12.5px;overflow-wrap:anywhere;min-width:0}
.lx-rec-status{font-size:11px;color:var(--dsw-alias-label-secondary,#667085);overflow-wrap:anywhere}
.lx-rec-time{margin-left:auto;font-variant-numeric:tabular-nums;font-size:12.5px;font-weight:600;white-space:nowrap}
.lx-transcript{max-height:170px;overflow-y:auto;background:var(--dsw-alias-bg-base,#fff);border:1px solid var(--dsw-alias-border-l1,#e3e5e8);border-radius:8px;padding:8px 10px;font-size:12.5px;line-height:1.7;white-space:pre-wrap;overflow-wrap:anywhere;word-break:break-word}
.lx-transcript .partial{color:var(--dsw-alias-label-secondary,#667085);font-style:italic}
.lx-minutes{max-height:180px;overflow-y:auto;background:var(--dsw-alias-bg-base,#fff);border:1px solid var(--dsw-alias-border-l1,#e3e5e8);border-radius:8px;padding:8px 10px;font-size:12px;line-height:1.65;overflow-wrap:anywhere;word-break:break-word}
.lx-minutes strong{display:block;font-size:11.5px;color:var(--dsw-alias-label-secondary,#667085);margin-bottom:4px}
.lx-minutes-body{white-space:pre-wrap}
.lx-tabs{display:flex;gap:4px;border-bottom:1px solid var(--dsw-alias-border-l1,#e3e5e8);flex:none}
.lx-tab{appearance:none;border:none;background:transparent;color:var(--dsw-alias-label-secondary,#667085);padding:6px 10px;font-size:12px;font-family:inherit;cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px}
.lx-tab:hover{color:var(--dsw-alias-label-primary,#1f2328)}
.lx-tab.active{color:var(--dsw-alias-brand-primary,#2f6feb);border-bottom-color:var(--dsw-alias-brand-primary,#2f6feb);font-weight:600}
.lx-rec-controls{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.lx-rec-start{display:flex;flex-direction:column;gap:8px}
.lx-section-title{font-size:12px;font-weight:650;color:var(--dsw-alias-label-secondary,#667085);letter-spacing:.4px}
.lx-rec-library{display:flex;flex-direction:column;gap:8px}
.lx-rec-item{border:1px solid var(--dsw-alias-border-l1,#e3e5e8);border-radius:9px;padding:8px;display:flex;flex-direction:column;gap:6px;background:var(--dsw-alias-bg-layer-1,#fff);min-width:0}
.lx-rec-item-head{display:flex;gap:6px;align-items:center;min-width:0}
.lx-rec-item-head strong{font-size:12.5px;overflow-wrap:anywhere;min-width:0}
.lx-rec-title-btn{appearance:none;border:none;background:transparent;padding:0;font:inherit;font-size:12.5px;font-weight:600;color:var(--dsw-alias-label-primary,#1f2328);cursor:pointer;text-align:left;overflow-wrap:anywhere;min-width:0}
.lx-rec-title-btn:hover{color:var(--dsw-alias-brand-primary,#2f6feb);text-decoration:underline}
.lx-rec-meta{font-size:11px;color:var(--dsw-alias-label-secondary,#667085);overflow-wrap:anywhere}
.lx-rec-preview{font-size:11.5px;color:var(--dsw-alias-label-secondary,#667085);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.lx-rec-actions{display:flex;flex-wrap:wrap;gap:6px}
.lx-field{display:flex;flex-direction:column;gap:4px;min-width:0}
.lx-field label{font-size:11.5px;color:var(--dsw-alias-label-secondary,#667085)}
.lx-check{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--dsw-alias-label-primary,#1f2328);cursor:pointer;overflow-wrap:anywhere}
.lx-grid-2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.lx-grid-3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.lx-modal-mask{position:absolute;inset:0;background:rgba(15,23,42,.38);display:flex;align-items:center;justify-content:center;padding:16px;z-index:30}
.lx-modal{width:min(620px,100%);max-height:100%;overflow-y:auto;background:var(--dsw-alias-bg-overlay,#fff);border:1px solid var(--dsw-alias-border-l1,#d9dde3);border-radius:14px;padding:16px;box-shadow:0 16px 44px rgba(0,0,0,.28);display:flex;flex-direction:column;gap:10px}
.lx-modal-head{display:flex;align-items:center;gap:8px}
.lx-modal-head strong{font-size:14px}
.lx-modal-head .lx-btn{margin-left:auto}
.lx-modal-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:4px}
.lx-cat-add{display:flex;gap:6px}
.lx-cat-list{display:flex;flex-direction:column;gap:6px}
.lx-cat-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;border:1px solid var(--dsw-alias-border-l1,#e3e5e8);border-radius:8px;padding:6px 8px;font-size:12.5px}
.lx-cat-row > span:first-child{font-weight:600;overflow-wrap:anywhere;min-width:0}
.lx-cat-count{margin-left:auto;font-size:11px;color:var(--dsw-alias-label-secondary,#667085);white-space:nowrap}
.lx-ai{position:absolute;right:14px;bottom:14px;width:min(430px,calc(100% - 28px));height:min(640px,calc(100% - 74px));min-height:260px;display:flex;flex-direction:column;background:var(--dsw-alias-bg-overlay,#fff);border:1px solid var(--dsw-alias-border-l1,#d9dde3);border-radius:14px;box-shadow:0 12px 34px rgba(0,0,0,.24);z-index:20;overflow:hidden}
.lx-ai-head{display:flex;align-items:center;gap:8px;padding:9px 12px;border-bottom:1px solid var(--dsw-alias-border-l1,#e3e5e8);flex:none;min-width:0;cursor:move;user-select:none}
.lx-ai-head strong{font-size:13px;white-space:nowrap}
.lx-ai-head small{color:var(--dsw-alias-label-secondary,#667085);font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.lx-ai-head .lx-panel-head-actions{margin-left:auto;display:flex;gap:6px;flex:none}
.lx-ai-body{flex:1;min-height:0;min-width:0;display:flex;flex-direction:column}
.lx-ai-quick{display:flex;flex-wrap:wrap;gap:6px;padding:6px 10px;border-bottom:1px solid var(--dsw-alias-border-l1,#e3e5e8);flex:none}
.lx-ai-conv{flex:1;min-height:0;min-width:0;display:flex;flex-direction:column}
.lx-ai-conv > div{flex:1;min-height:0;min-width:0}
.lx-ai-empty{flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px;gap:10px;color:var(--dsw-alias-label-secondary,#667085);overflow-y:auto}
.lx-ai-empty h3{margin:0;font-size:14px;color:var(--dsw-alias-label-primary,#1f2328)}
.lx-ai-empty p{margin:0;font-size:12px;line-height:1.65;max-width:300px;overflow-wrap:anywhere}
.lx-fab{position:absolute;right:16px;bottom:16px;width:52px;height:52px;border-radius:50%;border:none;background:var(--dsw-alias-brand-primary,#2f6feb);color:var(--dsw-alias-bg-base,#fff);font-weight:700;font-size:13px;box-shadow:0 6px 18px rgba(0,0,0,.22);cursor:pointer;z-index:12;display:flex;align-items:center;justify-content:center;font-family:inherit}
.lx-rec.minimized,.lx-ai.minimized{width:min(320px,calc(100% - 28px));height:auto;max-height:none;min-height:0}
.lx-rec.minimized .lx-rec-body,.lx-ai.minimized .lx-ai-body,.lx-ai.minimized .lx-ai-quick{display:none}
.lx-toast{position:absolute;left:50%;bottom:18px;transform:translateX(-50%);max-width:calc(100% - 32px);background:var(--dsw-alias-label-primary,#1f2328);color:var(--dsw-alias-bg-base,#fff);border-radius:8px;padding:8px 14px;font-size:12.5px;z-index:40;box-shadow:0 8px 24px rgba(0,0,0,.2);overflow-wrap:anywhere;text-align:center}
@container (max-width:760px){
  .lx-main{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(150px,38%) minmax(0,1fr)}
  .lx-side{border-right:none;border-bottom:1px solid var(--dsw-alias-border-l1,#e3e5e8)}
  .lx-brand small{display:none}
  .lx-title-input{font-size:17px}
  .lx-grid-3{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@container (max-width:520px){
  .lx-grid-2,.lx-grid-3{grid-template-columns:minmax(0,1fr)}
  .lx-ai{right:8px;bottom:8px;width:calc(100% - 16px);height:calc(100% - 62px)}
  .lx-rec{left:8px;bottom:8px;width:calc(100% - 16px);max-height:calc(100% - 62px)}
  .lx-toolbar{padding:8px 10px}
  .lx-editor-head{padding:10px 12px 6px}
  .lx-content{padding:4px 12px 14px}
}
`

    async function request(path, options = {}) {
      const headers = { ...(options.headers || {}) }
      if (typeof options.body === 'string' && !headers['content-type']) headers['content-type'] = 'application/json'
      const res = await fetch(API + path, { method: options.method || 'GET', headers, body: options.body })
      const text = await res.text()
      let data = null
      if (text) {
        try { data = JSON.parse(text) } catch { data = { error: text } }
      }
      if (!res.ok) {
        const message = (data && (data.error || data.message)) || `请求失败（${res.status}）`
        const error = new Error(message)
        error.status = res.status
        throw error
      }
      return data
    }

    function pad2(n) { return String(n).padStart(2, '0') }
    function fmtDateTime(iso) {
      const d = new Date(iso)
      if (Number.isNaN(d.getTime())) return ''
      return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`
    }
    function fmtDuration(ms) {
      const total = Math.max(0, Math.round(Number(ms || 0) / 1000))
      const h = Math.floor(total / 3600)
      const m = Math.floor((total % 3600) / 60)
      const s = total % 60
      return h > 0 ? `${h}:${pad2(m)}:${pad2(s)}` : `${pad2(m)}:${pad2(s)}`
    }
    function downloadBlob(name, blob) {
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = name
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 2000)
    }
    function safeFileName(name) {
      return String(name || '笔记').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 80) || '笔记'
    }
    function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)) }

    class Downsampler {
      constructor(ratio) {
        this.ratio = ratio
        this.buffer = new Float32Array(0)
        this.start = 0
        this.next = 0
      }
      push(input) {
        if (!input || !input.length) return new Float32Array(0)
        const merged = new Float32Array(this.buffer.length + input.length)
        merged.set(this.buffer, 0)
        merged.set(input, this.buffer.length)
        this.buffer = merged
        const out = []
        while (true) {
          const pos = this.next * this.ratio
          const index = Math.floor(pos - this.start)
          if (index + 1 >= this.buffer.length) break
          if (index < 0) { this.next++; continue }
          const frac = pos - this.start - index
          out.push(this.buffer[index] + (this.buffer[index + 1] - this.buffer[index]) * frac)
          this.next++
        }
        const drop = Math.max(0, Math.floor(this.next * this.ratio - this.start))
        if (drop > 0) {
          this.buffer = this.buffer.slice(drop)
          this.start += drop
        }
        return Float32Array.from(out)
      }
    }

    class AudioSender {
      constructor() {
        this.id = null
        this.queue = []
        this.running = false
        this.failures = 0
        this.onError = null
      }
      start(id) {
        this.id = id
        this.queue = []
        this.running = false
        this.failures = 0
      }
      push(chunk) {
        if (!this.id) return
        this.queue.push(chunk)
        void this.kick()
      }
      async kick() {
        if (this.running || !this.id) return
        this.running = true
        try {
          while (this.queue.length && this.id) {
            const chunk = this.queue[0]
            try {
              const res = await fetch(`${API}/recording/audio?id=${encodeURIComponent(this.id)}`, {
                method: 'POST',
                headers: { 'content-type': 'application/octet-stream' },
                body: chunk
              })
              if (!res.ok) {
                let message = '音频保存失败'
                try { const data = await res.json(); message = data.error || message } catch {}
                throw new Error(message)
              }
              this.queue.shift()
              this.failures = 0
            } catch (error) {
              this.failures++
              this.onError?.(error)
              await sleep(Math.min(3000, 400 * this.failures))
            }
          }
        } finally {
          this.running = false
          if (this.queue.length && this.id) void this.kick()
        }
      }
      async flush(timeoutMs = 15000) {
        const started = Date.now()
        while ((this.running || this.queue.length) && Date.now() - started < timeoutMs) await sleep(60)
        return this.queue.length === 0
      }
      stop() {
        this.id = null
        this.queue = []
      }
    }

    function recStatusLabel(record, phase) {
      if (phase === 'recording' && record) {
        const s = record.status
        if (s === 'live') return '正在实时转写'
        if (s === 'connecting') return '正在连接语音识别，先在本机录音…'
        if (s === 'reconnecting') return '识别暂时连不上，本机继续录音'
        if (s === 'recording-local') return '未配置语音识别，先在本机录音'
        if (s === 'finalizing') return '正在整理转写…'
        return '正在录音…'
      }
      const s = (record && record.status) || ''
      if (s === 'live') return '实时转写中'
      if (s === 'connecting') return '正在连接识别…'
      if (s === 'reconnecting' || s === 'transcribe-waiting') return '识别连不上，重试中…'
      if (s === 'recording-local') return '本机录音中'
      if (s === 'finalizing') return '正在整理转写…'
      if (s === 'transcribing') return '正在补转写…'
      if (s === 'done') return '转写完成'
      if (s === 'recorded') return record && record.needsTranscribe ? '待补转写' : '已保存'
      if (s === 'recording') return '录音中'
      return s || '已保存'
    }

    function latestRecordingFor(noteId, recordings) {
      if (!noteId) return ''
      const list = recordings.filter((r) => r.noteId === noteId).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      return list[0]?.id || ''
    }

    function Panel({ service, entry, conversation, pluginCtx }) {
      const [bundle, setBundle] = useState(null)
      const [loadError, setLoadError] = useState('')
      const [selectedId, setSelectedId] = useState('')
      const [categoryFilter, setCategoryFilter] = useState('all')
      const [sortBy, setSortBy] = useState('created-desc')
      const [search, setSearch] = useState('')
      const [editor, setEditor] = useState(EMPTY_EDITOR)
      const [dirty, setDirty] = useState(false)
      const [saving, setSaving] = useState(false)
      const [modal, setModal] = useState(null)
      const [settingsForm, setSettingsForm] = useState(null)
      const [settingsBusy, setSettingsBusy] = useState(false)
      const [newCategoryName, setNewCategoryName] = useState('')
      const [aiOpen, setAiOpen] = useState(false)
      const [previewMode, setPreviewMode] = useState(false)
      const [aiBusy, setAiBusy] = useState(false)
      const [aiHint, setAiHint] = useState('')
      const [sessionTick, setSessionTick] = useState(0)
      const [recOpen, setRecOpen] = useState(false)
      const [rec, setRec] = useState(null)
      const [recTab, setRecTab] = useState('transcript')
      const [minutesStatus, setMinutesStatus] = useState('idle')
      const [recTitle, setRecTitle] = useState('')
      const [recError, setRecError] = useState('')
      const [contextRecId, setContextRecId] = useState('')
      const [toast, setToast] = useState('')
      const [importBusy, setImportBusy] = useState(false)
      const [recBox, setRecBox] = useState({ x: null, y: null, minimized: false })
      const [aiBox, setAiBox] = useState({ x: null, y: null, minimized: false })

      const rootRef = useRef(null)
      const recElRef = useRef(null)
      const aiElRef = useRef(null)
      const transcriptRef = useRef(null)
      const lastMinutesKeyRef = useRef('')
      const pendingAutoMinutesRef = useRef(null)
      const editorRef = useRef(EMPTY_EDITOR)
      const dirtyRef = useRef(false)
      const editRevRef = useRef(0)
      const selectedIdRef = useRef('')
      const recorderRef = useRef({
        stream: null, audioCtx: null, processor: null, source: null, gain: null,
        down: null, sender: null, pcmBuffer: new Uint8Array(0), paused: false, active: false, id: null
      })

      const beginDrag = useCallback((event, setBox, elRef) => {
        if (event.button !== undefined && event.button !== 0) return
        if (event.target?.closest?.('button, input, textarea, select, a')) return
        const root = rootRef.current
        const el = elRef.current
        if (!root || !el) return
        event.preventDefault()
        const rootRect = root.getBoundingClientRect()
        const elRect = el.getBoundingClientRect()
        const startX = event.clientX
        const startY = event.clientY
        const originX = elRect.left - rootRect.left
        const originY = elRect.top - rootRect.top
        setBox((prev) => ({ ...prev, x: originX, y: originY }))
        const move = (ev) => {
          const maxX = Math.max(0, rootRect.width - elRect.width)
          const maxY = Math.max(0, rootRect.height - elRect.height)
          const x = Math.min(maxX, Math.max(0, originX + ev.clientX - startX))
          const y = Math.min(maxY, Math.max(0, originY + ev.clientY - startY))
          setBox((prev) => ({ ...prev, x, y }))
        }
        const stop = () => {
          window.removeEventListener('pointermove', move)
          window.removeEventListener('pointerup', stop)
          window.removeEventListener('pointercancel', stop)
        }
        window.addEventListener('pointermove', move)
        window.addEventListener('pointerup', stop)
        window.addEventListener('pointercancel', stop)
      }, [])

      // Keep a dragged floating window inside the workbench after resizing or minimizing.
      useEffect(() => {
        const root = rootRef.current
        if (!root) return
        const clamp = () => {
          const rootRect = root.getBoundingClientRect()
          for (const [elRef, setBox] of [[recElRef, setRecBox], [aiElRef, setAiBox]]) {
            const el = elRef.current
            if (!el) continue
            const width = el.offsetWidth
            const height = el.offsetHeight
            setBox((prev) => {
              if (prev.x == null || prev.y == null) return prev
              const x = Math.min(Math.max(0, rootRect.width - width), Math.max(0, prev.x))
              const y = Math.min(Math.max(0, rootRect.height - height), Math.max(0, prev.y))
              return x === prev.x && y === prev.y ? prev : { ...prev, x, y }
            })
          }
        }
        clamp()
        let observer
        if (typeof ResizeObserver !== 'undefined') {
          observer = new ResizeObserver(clamp)
          observer.observe(root)
        }
        window.addEventListener('resize', clamp)
        return () => {
          observer?.disconnect()
          window.removeEventListener('resize', clamp)
        }
      }, [recOpen, aiOpen, recBox.minimized, aiBox.minimized])

      const boxStyle = (box) => (
        box.x != null && box.y != null ? { left: box.x, top: box.y, right: 'auto', bottom: 'auto' } : {}
      )

      useEffect(() => { selectedIdRef.current = selectedId }, [selectedId])
      useEffect(() => {
        if (!toast) return
        const timer = setTimeout(() => setToast(''), 3800)
        return () => clearTimeout(timer)
      }, [toast])
      useEffect(() => {
        const el = transcriptRef.current
        if (el) el.scrollTop = el.scrollHeight
      }, [rec?.id, rec?.live?.transcript, rec?.live?.partial, rec?.phase])

      const refreshBundle = useCallback(async () => {
        const data = await request('/data')
        setBundle(data)
        return data
      }, [])

      useEffect(() => {
        refreshBundle().catch((error) => setLoadError(error?.message || '加载失败。'))
      }, [refreshBundle])

      useEffect(() => {
        if (!aiOpen) return
        const timer = setInterval(() => {
          refreshBundle().catch(() => {})
        }, 2500)
        return () => clearInterval(timer)
      }, [aiOpen, refreshBundle])

      useEffect(() => {
        const onFocus = () => { refreshBundle().catch(() => {}) }
        window.addEventListener('focus', onFocus)
        return () => window.removeEventListener('focus', onFocus)
      }, [refreshBundle])

      // Automatically ask AI for meeting minutes after a recording stops.
      useEffect(() => {
        if (!rec || rec.phase !== 'stopped') return
        const pending = pendingAutoMinutesRef.current
        if (!pending || pending.id !== rec.id) return
        pendingAutoMinutesRef.current = null
        const transcript = String(rec.live?.transcript || '').trim()
        if (!transcript) return
        void askAiForRecording({ id: rec.id, title: pending.title || rec.title })
      }, [rec?.phase, rec?.id, rec?.live?.transcript])

      // Show generated minutes in the recorder window as soon as they are saved.
      useEffect(() => {
        if (!rec?.id) return
        const stored = recordings.find((r) => r.id === rec.id)
        const minutes = String(stored?.minutes || '').trim()
        if (!minutes) return
        const key = `${rec.id}::${minutes}`
        if (lastMinutesKeyRef.current === key) return
        lastMinutesKeyRef.current = key
        setMinutesStatus('ready')
        if (minutesStatus === 'requested') {
          setRecTab('minutes')
        } else if (!String(rec.live?.transcript || stored?.transcript || '').trim()) {
          setRecTab('minutes')
        }
      }, [rec?.id, bundle?.recordings, minutesStatus])

      // While waiting for AI-generated minutes, pick up saved changes promptly.
      useEffect(() => {
        if (minutesStatus !== 'requested' || !rec?.id) return
        const timer = setInterval(() => { refreshBundle().catch(() => {}) }, 1500)
        const timeout = setTimeout(() => {
          setMinutesStatus((status) => status === 'requested' ? 'failed' : status)
        }, 120000)
        return () => {
          clearInterval(timer)
          clearTimeout(timeout)
        }
      }, [minutesStatus, rec?.id, refreshBundle])

      // Pick a note to show when none (or a deleted one) is selected.
      useEffect(() => {
        if (!bundle) return
        if (selectedId && bundle.notes.some((n) => n.id === selectedId)) return
        const first = [...bundle.notes].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0]
        if (first) {
          setSelectedId(first.id)
          selectedIdRef.current = first.id
          applyEditor(first)
          setContextRecId(latestRecordingFor(first.id, bundle.recordings))
        } else {
          setSelectedId('')
          selectedIdRef.current = ''
          applyEditor(null)
          setContextRecId('')
        }
      }, [bundle, selectedId])

      // Keep the server-side "current note / current recording" context fresh for AI tools.
      useEffect(() => {
        const timer = setTimeout(() => {
          request('/context', { method: 'POST', body: JSON.stringify({ noteId: selectedId || '', recordingId: contextRecId || '' }) }).catch(() => {})
        }, 250)
        return () => clearTimeout(timer)
      }, [selectedId, contextRecId])

      function applyEditor(note) {
        editRevRef.current++
        const next = note
          ? { title: note.title || '', content: note.content || '', categoryId: note.categoryId || '' }
          : { ...EMPTY_EDITOR }
        editorRef.current = next
        setEditor(next)
        dirtyRef.current = false
        setDirty(false)
      }

      function changeEditor(patch) {
        editRevRef.current++
        setEditor((prev) => {
          const next = { ...prev, ...patch }
          editorRef.current = next
          return next
        })
        dirtyRef.current = true
        setDirty(true)
      }

      const saveCurrent = useCallback(async () => {
        const id = selectedIdRef.current
        if (!id || !dirtyRef.current) return null
        const rev = editRevRef.current
        const payload = { id, ...editorRef.current }
        setSaving(true)
        try {
          const res = await request('/note/save', { method: 'POST', body: JSON.stringify(payload) })
          setBundle((prev) => prev ? { ...prev, notes: prev.notes.map((n) => n.id === res.note.id ? res.note : n) } : prev)
          if (editRevRef.current === rev) {
            dirtyRef.current = false
            setDirty(false)
          }
          return res.note
        } catch (error) {
          setToast(`保存失败：${error?.message || error}`)
          return null
        } finally {
          setSaving(false)
        }
      }, [])

      useEffect(() => {
        if (!dirty || !selectedId) return
        const timer = setTimeout(() => { void saveCurrent() }, 900)
        return () => clearTimeout(timer)
      }, [editor, dirty, selectedId, saveCurrent])

      async function flushSave() {
        if (dirtyRef.current) await saveCurrent()
      }

      const notes = bundle?.notes || []
      const categories = bundle?.categories || []
      const recordings = bundle?.recordings || []
      const settings = bundle?.settings || {}
      const selectedNote = notes.find((n) => n.id === selectedId) || null
      const linkedRecordings = selectedId
        ? recordings.filter((r) => r.noteId === selectedId).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
        : []
      const noteRecordingLinks = (() => {
        const items = []
        const seen = new Set()
        for (const match of String(editor.content || '').matchAll(/lingxi-recording:\/\/([A-Za-z0-9_-]+)/g)) {
          const item = recordings.find((r) => r.id === match[1])
          if (item && !seen.has(item.id)) {
            seen.add(item.id)
            items.push(item)
          }
        }
        for (const item of linkedRecordings) {
          if (!seen.has(item.id)) {
            seen.add(item.id)
            items.push(item)
          }
        }
        return items
      })()
      const categoryName = (id) => categories.find((c) => c.id === id)?.name || '未分类'

      const visibleNotes = useMemo(() => {
        let list = notes
        if (categoryFilter === 'uncategorized') list = list.filter((n) => !n.categoryId)
        else if (categoryFilter !== 'all') list = list.filter((n) => n.categoryId === categoryFilter)
        const q = search.trim().toLowerCase()
        if (q) {
          list = list.filter((n) => {
            if (String(n.title || '').toLowerCase().includes(q) || String(n.content || '').toLowerCase().includes(q)) return true
            return recordings.some((r) => r.noteId === n.id && (String(r.title || '').toLowerCase().includes(q) || String(r.transcript || '').toLowerCase().includes(q)))
          })
        }
        const sorted = [...list]
        if (sortBy === 'created-asc') sorted.sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))
        else if (sortBy === 'updated-desc') sorted.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
        else if (sortBy === 'title') sorted.sort((a, b) => String(a.title || '').localeCompare(String(b.title || ''), 'zh'))
        else sorted.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
        return sorted
      }, [notes, recordings, categoryFilter, search, sortBy])

      function snippetOf(note) {
        const q = search.trim().toLowerCase()
        const content = String(note.content || '')
        if (!q) return content.replace(/\s+/g, ' ').slice(0, 90)
        const index = content.toLowerCase().indexOf(q)
        if (index >= 0) {
          return `${index > 18 ? '…' : ''}${content.slice(Math.max(0, index - 18), index + q.length + 60).replace(/\s+/g, ' ')}…`
        }
        const rec = recordings.find((r) => r.noteId === note.id && (String(r.title || '').toLowerCase().includes(q) || String(r.transcript || '').toLowerCase().includes(q)))
        if (rec) return `录音「${rec.title}」：${String(rec.transcript || '').replace(/\s+/g, ' ').slice(0, 60)}`
        return content.replace(/\s+/g, ' ').slice(0, 90)
      }

      async function selectNote(id) {
        if (id === selectedId) return
        if (dirtyRef.current) await saveCurrent()
        const note = notes.find((n) => n.id === id)
        if (!note) return
        setSelectedId(id)
        selectedIdRef.current = id
        applyEditor(note)
        setContextRecId(latestRecordingFor(id, recordings))
      }

      async function createNote() {
        if (dirtyRef.current) await saveCurrent()
        try {
          const categoryId = categoryFilter !== 'all' && categoryFilter !== 'uncategorized' ? categoryFilter : ''
          const res = await request('/note/create', { method: 'POST', body: JSON.stringify({ title: '未命名笔记', content: '', categoryId }) })
          setBundle((prev) => prev ? { ...prev, notes: [...prev.notes, res.note] } : prev)
          setSelectedId(res.note.id)
          selectedIdRef.current = res.note.id
          applyEditor(res.note)
          setContextRecId('')
        } catch (error) {
          setToast(`新建失败：${error?.message || error}`)
        }
      }

      async function deleteCurrentNote() {
        if (!selectedId) return
        const title = editorRef.current.title || '未命名笔记'
        if (!window.confirm(`删除笔记「${title}」？此操作不可恢复。`)) return
        try {
          await request('/note/delete', { method: 'POST', body: JSON.stringify({ id: selectedId }) })
          const remaining = notes.filter((n) => n.id !== selectedId).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
          const next = remaining[0] || null
          setBundle((prev) => prev ? { ...prev, notes: prev.notes.filter((n) => n.id !== selectedId) } : prev)
          if (next) {
            setSelectedId(next.id)
            selectedIdRef.current = next.id
            applyEditor(next)
            setContextRecId(latestRecordingFor(next.id, recordings))
          } else {
            setSelectedId('')
            selectedIdRef.current = ''
            applyEditor(null)
            setContextRecId('')
          }
        } catch (error) {
          setToast(`删除失败：${error?.message || error}`)
        }
      }

      function exportCurrentMarkdown() {
        const title = editorRef.current.title || '未命名笔记'
        const text = `# ${title}\n\n${editorRef.current.content || ''}`
        downloadBlob(`${safeFileName(title)}.md`, new Blob([text], { type: 'text/markdown;charset=utf-8' }))
      }

      async function exportAll() {
        try {
          const res = await fetch(`${API}/export`)
          if (!res.ok) throw new Error(`导出失败（${res.status}）`)
          const blob = await res.blob()
          const stamp = new Date().toISOString().slice(0, 10)
          downloadBlob(`lingxi-notes-${stamp}.json`, blob)
          setToast('已导出全部笔记（JSON，含分类和录音转写文字，不含音频文件）。')
        } catch (error) {
          setToast(`导出失败：${error?.message || error}`)
        }
      }

      function importAll() {
        if (importBusy) return
        const input = document.createElement('input')
        input.type = 'file'
        input.accept = '.json,application/json'
        input.onchange = async () => {
          const file = input.files && input.files[0]
          if (!file) return
          setImportBusy(true)
          try {
            const text = await file.text()
            let data
            try { data = JSON.parse(text) } catch { throw new Error('文件不是有效的 JSON。') }
            const res = await request('/import', { method: 'POST', body: JSON.stringify({ data }) })
            setBundle(res.bundle)
            setToast(`导入完成：新增笔记 ${res.summary.notesAdded} 篇、分类 ${res.summary.categoriesAdded} 个；跳过已存在笔记 ${res.summary.notesSkipped} 篇。`)
          } catch (error) {
            setToast(`导入失败：${error?.message || error}`)
          } finally {
            setImportBusy(false)
          }
        }
        input.click()
      }

      function openSettings() {
        const s = settings
        const services = {}
        for (const key of ['nano', '2pass']) {
          const service = s.services?.[key] || {}
          services[key] = {
            url: service.url || '',
            token: '',
            tokenConfigured: Boolean(service.tokenConfigured),
            clearToken: false,
            tlsInsecure: key === 'nano' ? service.tlsInsecure !== false : Boolean(service.tlsInsecure)
          }
        }
        setSettingsForm({
          protocol: s.protocol || 'nano',
          services,
          language: s.language || 'zh',
          spkThreshold: s.spkThreshold ?? 0.55,
          maxSpeakers: s.maxSpeakers ?? 8,
          punc: s.punc !== false,
          hotwords: s.hotwords || ''
        })
        setModal('settings')
      }

      async function saveSettings() {
        if (!settingsForm || settingsBusy) return
        setSettingsBusy(true)
        try {
          const services = {}
          for (const key of ['nano', '2pass']) {
            const current = settingsForm.services[key]
            const service = {
              url: current.url,
              clearToken: Boolean(current.clearToken),
              tlsInsecure: Boolean(current.tlsInsecure)
            }
            if (current.token && current.token.trim()) service.token = current.token.trim()
            services[key] = service
          }
          const asr = {
            protocol: settingsForm.protocol,
            services,
            language: settingsForm.language,
            spkThreshold: Number(settingsForm.spkThreshold),
            maxSpeakers: Number(settingsForm.maxSpeakers),
            punc: Boolean(settingsForm.punc),
            hotwords: settingsForm.hotwords
          }
          const res = await request('/settings', { method: 'POST', body: JSON.stringify({ asr }) })
          setBundle((prev) => prev ? { ...prev, settings: res.settings } : prev)
          setModal(null)
          setToast('语音识别设置已保存（仅保存在本机）。')
        } catch (error) {
          setToast(`保存设置失败：${error?.message || error}`)
        } finally {
          setSettingsBusy(false)
        }
      }

      async function addCategory() {
        const name = newCategoryName.trim()
        if (!name) return
        try {
          const res = await request('/category/create', { method: 'POST', body: JSON.stringify({ name }) })
          setBundle((prev) => prev ? { ...prev, categories: [...prev.categories, res.category] } : prev)
          setNewCategoryName('')
          setToast(res.created ? '分类已添加。' : '已有同名分类。')
        } catch (error) {
          setToast(`添加分类失败：${error?.message || error}`)
        }
      }

      async function renameCategory(category) {
        const name = window.prompt('新的分类名称', category.name)
        if (!name || !name.trim() || name.trim() === category.name) return
        try {
          const res = await request('/category/rename', { method: 'POST', body: JSON.stringify({ id: category.id, name: name.trim() }) })
          setBundle((prev) => prev ? { ...prev, categories: prev.categories.map((c) => c.id === category.id ? res.category : c) } : prev)
        } catch (error) {
          setToast(`重命名失败：${error?.message || error}`)
        }
      }

      async function deleteCategoryConfirm(category) {
        if (!window.confirm(`删除分类「${category.name}」？其中的笔记会变成未分类，不会被删除。`)) return
        try {
          await request('/category/delete', { method: 'POST', body: JSON.stringify({ id: category.id }) })
          setBundle((prev) => prev ? {
            ...prev,
            categories: prev.categories.filter((c) => c.id !== category.id),
            notes: prev.notes.map((n) => n.categoryId === category.id ? { ...n, categoryId: '' } : n)
          } : prev)
          if (editorRef.current.categoryId === category.id) {
            changeEditor({ categoryId: '' })
          }
          if (categoryFilter === category.id) setCategoryFilter('all')
        } catch (error) {
          setToast(`删除分类失败：${error?.message || error}`)
        }
      }

      // ---- AI conversation ------------------------------------------------
      function isOwnedSession(id) {
        if (!id || !entry?.id) return false
        try {
          const bindings = service?.state?.sessionBindings
          if (bindings) return bindings[id] === entry.id
          if (typeof service?.ownsSession === 'function') return service.ownsSession(id)
        } catch {}
        return false
      }
      const currentSessionId = (() => {
        try { return service?.currentSession?.() || '' } catch { return '' }
      })()
      const hasSession = isOwnedSession(currentSessionId)

      async function ensureConversation() {
        const current = (() => {
          try { return service?.currentSession?.() || '' } catch { return '' }
        })()
        if (current && isOwnedSession(current)) return current
        if (typeof service?.newSession !== 'function') {
          setAiHint('当前 BISHENG 版本不支持从工作台打开 AI 对话，请在左侧新建会话后使用。')
          return null
        }
        setAiBusy(true)
        try {
          const id = await service.newSession()
          if (id) {
            for (let i = 0; i < 40 && !isOwnedSession(id); i++) await sleep(50)
          }
          setSessionTick((v) => v + 1)
          if (!id) {
            setAiHint('还没有可用的对话工作区。请在弹出的文件夹选择器里选一个资料文件夹；取消不会影响笔记。')
            return null
          }
          setAiHint('')
          return id
        } catch (error) {
          setAiHint(error?.message || '无法打开 AI 对话。')
          return null
        } finally {
          setAiBusy(false)
        }
      }

      async function startNewConversation() {
        if (typeof service?.newSession !== 'function') {
          setAiHint('当前 BISHENG 版本不支持从工作台新建 AI 对话，请在左侧新建会话后使用。')
          return
        }
        setAiBusy(true)
        setAiHint('')
        try {
          const id = await service.newSession()
          if (id) {
            for (let i = 0; i < 40 && !isOwnedSession(id); i++) await sleep(50)
          }
          setSessionTick((v) => v + 1)
          if (!id) setAiHint('还没有可用的对话工作区。请在弹出的文件夹选择器里选一个资料文件夹；取消不会影响笔记。')
        } catch (error) {
          setAiHint(error?.message || '无法新建对话。')
        } finally {
          setAiBusy(false)
        }
      }

      async function sendAiPrompt(sessionId, text) {
        try {
          const sessions = pluginCtx.sessions || pluginCtx.get?.('sessions')
          const conversation = pluginCtx.conversation || pluginCtx.get?.('conversation')
          if (!sessions || !sessionId) return false
          let sent = false
          await sessions.using(sessionId, { source: 'lingxi-notes' }, async (reference) => {
            const binding = await reference.ready
            const scoped = binding.ctx.get?.('conversation') || conversation
            if (scoped && typeof scoped.send === 'function') {
              await scoped.send(text)
              sent = true
              return
            }
            const input = conversation?.input?.for?.(binding.ctx)
            if (!input) return
            const snapshot = input.state?.getSnapshot?.()
            if (snapshot?.draft && snapshot.draft.trim()) return
            input.setDraft(text)
            if (typeof input.submit === 'function') input.submit()
            sent = true
          })
          return sent
        } catch (error) {
          console.error('[lingxi-notes] 发送 AI 请求失败', error)
          return false
        }
      }

      function openAiPanel() {
        setAiOpen(true)
        setAiBox((prev) => ({ ...prev, minimized: false }))
      }

      async function askAiAboutNote() {
        setAiOpen(true)
        setAiBox((prev) => ({ ...prev, minimized: false }))
        const id = await ensureConversation()
        if (!id) return
        const prompt = `请先使用 lingxi_get_current_context 和 lingxi_read_note 读取我当前打开的笔记，然后帮我整理归纳：提炼主题、关键要点和待办事项。先给出整理结果，完成后询问我是否保存为新笔记或追加到当前笔记。`
        const ok = await sendAiPrompt(id, prompt)
        if (!ok) setAiHint('发送 AI 请求失败，可在对话框里直接输入：帮我整理归纳当前笔记。')
      }

      async function askAiHistory() {
        setAiOpen(true)
        setAiBox((prev) => ({ ...prev, minimized: false }))
        const id = await ensureConversation()
        if (!id) return
        const prompt = `请使用 lingxi_list_notes 列出我最近的历史笔记标题和摘要，并告诉我可以按哪些关键词继续查询历史笔记内容；也可以先用 lingxi_search_notes 按当前笔记标题帮我找相关历史笔记。`
        const ok = await sendAiPrompt(id, prompt)
        if (!ok) setAiHint('发送 AI 请求失败，可在对话框里直接输入：帮我查询历史笔记。')
      }

      async function askAiForRecording(record) {
        setContextRecId(record.id)
        try { await request('/context', { method: 'POST', body: JSON.stringify({ noteId: selectedId || '', recordingId: record.id }) }) } catch {}
        setMinutesStatus('requested')
        if (rec?.id === record.id) setRecTab('minutes')
        setAiOpen(true)
        setAiBox((prev) => ({ ...prev, minimized: false }))
        const id = await ensureConversation()
        if (!id) { setMinutesStatus('failed'); return }
        const prompt = `请先使用 lingxi_get_current_context（或 lingxi_read_recording）读取当前录音的转写内容，然后生成一份会议纪要，包含：会议主题、时间、参会/说话人、主要议题、讨论要点、决议、待办事项（负责人和截止时间）。如果转写内容不完整，请先说明。生成后立即调用 lingxi_update_recording_minutes（recordingId="${record.id}"，minutes=完整纪要正文）把纪要保存到录音的“会议纪要”标签页，不要直接写入笔记；然后简短告诉我纪要已生成，可在录音窗口的“会议纪要”页单独插入笔记。如果我明确要求插入当前笔记或保存为新笔记，再调用 lingxi_save_recording_minutes（recordingId="${record.id}"，minutes=纪要内容；插入当前笔记时传 noteId="${selectedId || ''}"，保存为新笔记时传 newNote=true）。如果我要求单独把录音链接和文字内容插入当前笔记，调用 lingxi_insert_recording_to_note（recordingId="${record.id}"）。`
        const ok = await sendAiPrompt(id, prompt)
        if (!ok) {
          setMinutesStatus('failed')
          setAiHint('发送 AI 请求失败，可在对话框里直接输入：请根据当前录音生成会议纪要。')
        }
      }

      // ---- recording ------------------------------------------------------
      function openRecorder() {
        setRecOpen(true)
        setRecBox((prev) => ({ ...prev, minimized: false }))
        setRecError('')
      }

      function openRecordingView(record) {
        if (!record?.id) return
        if (rec && (rec.phase === 'recording' || rec.phase === 'stopping')) {
          setRecOpen(true)
          setToast('当前正在录音，请先停止录音后再打开其他录音。')
          return
        }
        const latest = recordings.find((r) => r.id === record.id) || record
        const status = latest.status || 'recorded'
        const phase = status === 'transcribing' ? 'transcribing' : 'stopped'
        setContextRecId(latest.id)
        setMinutesStatus(latest.minutes ? 'ready' : 'idle')
        lastMinutesKeyRef.current = `${latest.id}::${latest.minutes || ''}`
        setRecTab(!latest.transcript && latest.minutes ? 'minutes' : 'transcript')
        setRec({
          id: latest.id,
          title: latest.title || '录音',
          phase,
          paused: false,
          live: {
            id: latest.id,
            status,
            transcript: latest.transcript || '',
            partial: '',
            durationMs: latest.durationMs || 0,
            needsTranscribe: Boolean(latest.needsTranscribe),
            error: latest.error || '',
            hasAudio: latest.hasAudio !== false
          }
        })
        setRecOpen(true)
        setRecBox((prev) => ({ ...prev, minimized: false }))
        setRecError('')
      }

      async function openMicrophone() {
        try {
          return await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
        } catch (error) {
          setRecError(`无法打开麦克风：${error?.message || error}`)
          return null
        }
      }

      function attachCapture(stream, id, title, initialLive) {
        const AC = window.AudioContext || window.webkitAudioContext
        const audioCtx = new AC()
        const source = audioCtx.createMediaStreamSource(stream)
        const processor = audioCtx.createScriptProcessor(4096, 1, 1)
        const gain = audioCtx.createGain()
        gain.gain.value = 0
        source.connect(processor)
        processor.connect(gain)
        gain.connect(audioCtx.destination)
        const sender = new AudioSender()
        sender.start(id)
        sender.onError = () => setRec((prev) => prev ? { ...prev, uploadError: '音频保存暂时失败，正在重试…' } : prev)
        const state = recorderRef.current
        Object.assign(state, {
          stream, audioCtx, processor, source, gain,
          down: new Downsampler(audioCtx.sampleRate / 16000),
          sender, pcmBuffer: new Uint8Array(0), paused: false, active: true, id
        })
        processor.onaudioprocess = (event) => {
          if (!state.active || state.paused) return
          const input = event.inputBuffer.getChannelData(0)
          const out = state.down.push(input)
          if (!out.length) return
          const int16 = new Int16Array(out.length)
          for (let i = 0; i < out.length; i++) {
            const s = Math.max(-1, Math.min(1, out[i]))
            int16[i] = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff)
          }
          const bytes = new Uint8Array(int16.buffer)
          const combined = new Uint8Array(state.pcmBuffer.length + bytes.length)
          combined.set(state.pcmBuffer, 0)
          combined.set(bytes, state.pcmBuffer.length)
          state.pcmBuffer = combined
          while (state.pcmBuffer.length >= 4800) {
            const chunk = state.pcmBuffer.slice(0, 4800)
            state.pcmBuffer = state.pcmBuffer.slice(4800)
            sender.push(chunk)
          }
        }
        setRec({ id, title, phase: 'recording', paused: false, uploadError: '', live: initialLive })
      }

      function stopStream(stream) {
        try { stream?.getTracks?.().forEach((track) => track.stop()) } catch {}
      }

      async function startRecording() {
        if (rec && (rec.phase === 'recording' || rec.phase === 'stopping' || rec.phase === 'transcribing')) return
        setRecError('')
        const stream = await openMicrophone()
        if (!stream) return
        let createdId = ''
        try {
          const title = recTitle.trim() || `录音 ${fmtDateTime(new Date().toISOString())}`
          const res = await request('/recording/start', { method: 'POST', body: JSON.stringify({ title, noteId: selectedId || '' }) })
          createdId = res.recording.id
          setContextRecId(createdId)
          attachCapture(stream, createdId, title, res.recording)
          setRecTab('transcript')
          setMinutesStatus('idle')
          lastMinutesKeyRef.current = ''
          setRecTitle('')
        } catch (error) {
          stopStream(stream)
          if (createdId) {
            try { await request('/recording/stop', { method: 'POST', body: JSON.stringify({ id: createdId }) }) } catch {}
          }
          setRecError(error?.message || '开始录音失败。')
        }
      }

      async function continueRecording(record) {
        if (!record?.id) return
        if (rec && (rec.phase === 'recording' || rec.phase === 'stopping' || rec.phase === 'transcribing')) return
        setRecError('')
        const stream = await openMicrophone()
        if (!stream) return
        try {
          const res = await request('/recording/continue', { method: 'POST', body: JSON.stringify({ id: record.id }) })
          setContextRecId(record.id)
          attachCapture(stream, record.id, record.title || res.recording.title || '录音', res.recording)
          setRecTab('transcript')
          setMinutesStatus('idle')
          lastMinutesKeyRef.current = ''
          setRecTitle('')
          setToast('已继续录音，新内容会追加到这段录音。')
        } catch (error) {
          stopStream(stream)
          setRecError(error?.message || '继续录音失败。')
        }
      }

      function togglePause() {
        const state = recorderRef.current
        if (!state.active) return
        state.paused = !state.paused
        setRec((prev) => prev ? { ...prev, paused: state.paused } : prev)
      }

      async function stopRecording() {
        const state = recorderRef.current
        const current = rec
        if (!current?.id) return
        if (state.active) {
          state.active = false
          if (state.pcmBuffer.length) {
            const even = state.pcmBuffer.length % 2 ? state.pcmBuffer.slice(0, state.pcmBuffer.length - 1) : state.pcmBuffer
            state.pcmBuffer = new Uint8Array(0)
            if (even.length) state.sender?.push(even)
          }
          try { state.processor?.disconnect(); state.source?.disconnect(); state.gain?.disconnect() } catch {}
          try { state.stream?.getTracks().forEach((t) => t.stop()) } catch {}
          try { await state.audioCtx?.close() } catch {}
          await state.sender?.flush(15000)
          state.sender?.stop()
          state.stream = null
          state.audioCtx = null
          state.processor = null
        }
        setRec((prev) => prev && prev.id === current.id ? { ...prev, phase: 'stopping' } : prev)
        pendingAutoMinutesRef.current = { id: current.id, title: current.title }
        try {
          const res = await request('/recording/stop', { method: 'POST', body: JSON.stringify({ id: current.id }) })
          const done = res.recording.status === 'done' || res.recording.status === 'recorded'
          setRec((prev) => prev && prev.id === current.id ? {
            ...prev,
            live: res.recording,
            phase: done ? 'stopped' : 'stopping'
          } : prev)
          if (done) void refreshBundle().catch(() => {})
        } catch (error) {
          pendingAutoMinutesRef.current = null
          setRecError(error?.message || '停止录音失败。')
          setRec((prev) => prev && prev.id === current.id ? { ...prev, phase: 'stopped' } : prev)
        }
      }

      async function closeRecorder() {
        if (rec && (rec.phase === 'recording' || rec.phase === 'stopping')) {
          if (!window.confirm('录音还在进行，关闭会停止并保存这段录音。继续吗？')) return
          await stopRecording()
        }
        setRecOpen(false)
      }

      // Poll live transcription while recording or transcribing.
      useEffect(() => {
        if (!rec?.id) return
        if (rec.phase === 'stopped' || rec.phase === 'idle') return
        let cancelled = false
        let timer = null
        const poll = async () => {
          try {
            const res = await request(`/recording/state?id=${encodeURIComponent(rec.id)}`)
            if (cancelled) return
            const live = res.recording
            const terminal = live.status === 'done' || live.status === 'recorded'
            setRec((prev) => {
              if (!prev || prev.id !== rec.id) return prev
              const phase = terminal && (prev.phase === 'stopping' || prev.phase === 'transcribing') ? 'stopped' : prev.phase
              return { ...prev, live, phase }
            })
            if (terminal) void refreshBundle().catch(() => {})
          } catch {}
          if (!cancelled) timer = setTimeout(poll, 650)
        }
        void poll()
        return () => { cancelled = true; if (timer) clearTimeout(timer) }
      }, [rec?.id, rec?.phase, refreshBundle])

      // Stop microphone if the panel unmounts while recording.
      useEffect(() => () => {
        const state = recorderRef.current
        if (!state.active) return
        state.active = false
        try { state.processor?.disconnect(); state.source?.disconnect(); state.gain?.disconnect() } catch {}
        try { state.stream?.getTracks().forEach((t) => t.stop()) } catch {}
        try { state.audioCtx?.close() } catch {}
        state.sender?.stop()
        if (state.id) {
          fetch(`${API}/recording/stop`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ id: state.id }),
            keepalive: true
          }).catch(() => {})
        }
      }, [])

      async function retranscribe(record) {
        try {
          await request('/recording/transcribe', { method: 'POST', body: JSON.stringify({ id: record.id }) })
          setContextRecId(record.id)
          setRec({
            id: record.id,
            title: record.title || '录音',
            phase: 'transcribing',
            paused: false,
            live: { id: record.id, status: 'transcribing', transcript: record.transcript || '', partial: '', durationMs: record.durationMs || 0, needsTranscribe: true, error: '', hasAudio: true }
          })
          setRecTab('transcript')
          setMinutesStatus('idle')
          setRecOpen(true)
          setRecBox((prev) => ({ ...prev, minimized: false }))
          setToast('已开始补转写；完成后可插入笔记或让 AI 分析。')
        } catch (error) {
          setToast(`补转写失败：${error?.message || error}`)
        }
      }

      async function appendBlockToCurrentNote(block, defaultTitle, successMessage) {
        if (dirtyRef.current) await saveCurrent()
        const sid = selectedIdRef.current
        if (!sid) {
          const created = await request('/note/create', {
            method: 'POST',
            body: JSON.stringify({
              title: defaultTitle,
              content: block,
              categoryId: categoryFilter !== 'all' && categoryFilter !== 'uncategorized' ? categoryFilter : ''
            })
          })
          setBundle((prev) => prev ? { ...prev, notes: [...prev.notes, created.note] } : prev)
          setSelectedId(created.note.id)
          selectedIdRef.current = created.note.id
          applyEditor(created.note)
          setRecOpen(false)
          setToast(successMessage)
          return
        }
        const base = editorRef.current.content || ''
        const content = `${base}${base.trim() ? '\n\n' : ''}${block}`
        const saved = await request('/note/save', {
          method: 'POST',
          body: JSON.stringify({ id: sid, title: editorRef.current.title, content, categoryId: editorRef.current.categoryId || '' })
        })
        const nextEditor = { ...editorRef.current, content }
        editRevRef.current++
        editorRef.current = nextEditor
        setEditor(nextEditor)
        dirtyRef.current = false
        setDirty(false)
        setBundle((prev) => prev ? { ...prev, notes: prev.notes.map((n) => n.id === saved.note.id ? saved.note : n) } : prev)
        setRecOpen(false)
        setToast(successMessage)
      }

      async function loadRecordingForInsert(record) {
        const res = await request(`/recording/state?id=${encodeURIComponent(record.id)}`)
        const latest = await refreshBundle().catch(() => null)
        const stored = latest?.recordings?.find((r) => r.id === record.id) || recordings.find((r) => r.id === record.id) || record
        const text = String(res.recording.transcript || stored.transcript || '').trim()
        const minutes = String(stored.minutes || record.minutes || '').trim()
        return { stored, text, minutes, needsTranscribe: Boolean(res.recording.needsTranscribe) }
      }

      async function insertTranscript(record) {
        try {
          const { stored, text, minutes, needsTranscribe } = await loadRecordingForInsert(record)
          if (!text && !minutes) {
            setToast(needsTranscribe ? '这段录音还没有转写文字，请先“补转写”或让 AI 生成纪要。' : '这段录音还没有转写文字或会议纪要。')
            return
          }
          const block = buildRecordingNote(stored, text, minutes)
          const title = stored.title || record.title || '录音'
          await appendBlockToCurrentNote(
            block,
            minutes ? `${title} 会议纪要` : title,
            minutes ? '录音链接、文字内容和会议纪要已插入当前笔记。' : '录音链接和文字内容已插入当前笔记。'
          )
        } catch (error) {
          setToast(`插入失败：${error?.message || error}`)
        }
      }

      async function insertTranscriptOnly(record) {
        try {
          const { stored, text, needsTranscribe } = await loadRecordingForInsert(record)
          if (!text) {
            setToast(needsTranscribe ? '这段录音还没有转写文字，请先“补转写”。' : '这段录音还没有转写文字。')
            return
          }
          const block = buildRecordingNote(stored, text, '', true, false)
          const title = stored.title || record.title || '录音'
          await appendBlockToCurrentNote(block, title, '录音链接和文字内容已插入当前笔记。')
        } catch (error) {
          setToast(`插入失败：${error?.message || error}`)
        }
      }

      async function insertMinutesOnly(record) {
        try {
          const { stored, minutes } = await loadRecordingForInsert(record)
          if (!minutes) {
            setToast('这段录音还没有会议纪要，请先让 AI 生成纪要。')
            return
          }
          const block = minutesSection(minutes)
          const title = `${stored.title || record.title || '录音'} 会议纪要`
          await appendBlockToCurrentNote(block, title, '会议纪要已单独插入当前笔记。')
        } catch (error) {
          setToast(`插入失败：${error?.message || error}`)
        }
      }

      function recordingLink(record) {
        const title = String(record.title || '录音').replace(/[\[\]\r\n]+/g, ' ').trim() || '录音'
        return `[录音：${title}](lingxi-recording://${record.id})`
      }

      function minutesSection(minutes) {
        const clean = String(minutes || '').trim()
        if (!clean) return ''
        return /^#{1,6}\s*会议纪要/.test(clean) ? clean : `### 会议纪要\n\n${clean}`
      }

      function buildRecordingNote(record, transcript, minutes, includeTranscript = true, includeMinutes = true) {
        const blocks = [recordingLink(record)]
        if (includeTranscript && transcript && transcript.trim()) blocks.push(`### 文字内容\n\n${transcript.trim()}`)
        if (includeMinutes) {
          const section = minutesSection(minutes)
          if (section) blocks.push(section)
        }
        return blocks.join('\n\n')
      }

      function renderInlineNote(line) {
        const parts = []
        const regex = /\[([^\]]+)\]\(([^)]+)\)/g
        let last = 0
        let key = 0
        for (const match of String(line).matchAll(regex)) {
          const index = match.index ?? 0
          if (index > last) parts.push(String(line).slice(last, index))
          const label = match[1]
          const url = match[2]
          if (url.startsWith('lingxi-recording://')) {
            const recId = url.slice('lingxi-recording://'.length)
            parts.push(h('button', {
              key: `l${key++}`, type: 'button', className: 'lx-inline-rec-link',
              title: '点击打开录音窗口',
              onClick: () => {
                const target = recordings.find((r) => r.id === recId)
                if (target) openRecordingView(target)
                else setToast('找不到对应的录音，可能已被删除。')
              }
            }, label))
          } else if (/^https?:\/\//i.test(url)) {
            parts.push(h('a', { key: `l${key++}`, href: url, target: '_blank', rel: 'noreferrer' }, label))
          } else {
            parts.push(`${label}（${url}）`)
          }
          last = index + match[0].length
        }
        if (last < String(line).length) parts.push(String(line).slice(last))
        return parts
      }

      function renderNotePreview(content) {
        const lines = String(content || '').split('\n')
        return h('div', { className: 'lx-preview' },
          lines.length
            ? lines.map((line, index) => h('div', { className: 'lx-preview-line', key: index }, renderInlineNote(line)))
            : h('div', { className: 'lx-hint' }, '还没有内容')
        )
      }

      async function deleteRecordingRecord(record) {
        if (!window.confirm(`删除录音「${record.title}」及本机音频文件？此操作不可恢复。`)) return
        try {
          await request('/recording/delete', { method: 'POST', body: JSON.stringify({ id: record.id }) })
          setBundle((prev) => prev ? { ...prev, recordings: prev.recordings.filter((r) => r.id !== record.id) } : prev)
          if (rec?.id === record.id) setRec(null)
          if (contextRecId === record.id) setContextRecId('')
          setToast('录音已删除。')
        } catch (error) {
          setToast(`删除录音失败：${error?.message || error}`)
        }
      }

      function renderCurrentRecorder() {
        const live = rec.live || {}
        const active = rec.phase === 'recording'
        const stopping = rec.phase === 'stopping'
        const working = rec.phase === 'transcribing'
        const stopped = rec.phase === 'stopped'
        const stored = recordings.find((r) => r.id === rec.id)
        const transcript = String(live.transcript || stored?.transcript || '')
        const transcriptText = transcript.trim()
        const minutes = String(stored?.minutes || live.minutes || '')
        const hasContent = Boolean(transcriptText || minutes)
        const activeTab = recTab === 'minutes' ? 'minutes' : 'transcript'
        return h('div', { className: 'lx-rec-current' },
          h('div', { className: 'lx-rec-head-row' },
            h('strong', null, rec.title || '录音'),
            h('span', { className: 'lx-rec-status' }, recStatusLabel(live, rec.phase)),
            (active || stopping) ? h('span', { className: 'lx-rec-time' }, fmtDuration(live.durationMs || 0)) : null
          ),
          rec.uploadError ? h('div', { className: 'lx-error' }, rec.uploadError) : null,
          live.pendingSeconds > 0.5 && (live.status === 'reconnecting' || live.status === 'transcribe-waiting') ? h('div', { className: 'lx-hint warn' }, `语音识别暂时连不上，已在本机缓存 ${live.pendingSeconds} 秒音频；恢复后会自动补发转写。`) : null,
          live.error ? h('div', { className: 'lx-error' }, live.error) : null,
          h('div', { className: 'lx-tabs', role: 'tablist' },
            h('button', {
              className: `lx-tab${activeTab === 'transcript' ? ' active' : ''}`, type: 'button', role: 'tab',
              'aria-selected': activeTab === 'transcript', onClick: () => setRecTab('transcript')
            }, '转写文字'),
            h('button', {
              className: `lx-tab${activeTab === 'minutes' ? ' active' : ''}`, type: 'button', role: 'tab',
              'aria-selected': activeTab === 'minutes', onClick: () => setRecTab('minutes')
            }, '会议纪要')
          ),
          activeTab === 'transcript'
            ? ((transcript || live.partial)
                ? h('div', { className: 'lx-transcript', ref: transcriptRef },
                    transcript ? h('span', null, transcript) : null,
                    live.partial ? h('span', { className: 'partial' }, transcript ? '\n' : '', live.partial) : null
                  )
                : h('div', { className: 'lx-hint' }, active ? '等待识别文字…' : '暂无转写文字'))
            : (minutes
                ? h('div', { className: 'lx-minutes' },
                    h('div', { className: 'lx-minutes-body' }, minutes)
                  )
                : h('div', { className: 'lx-hint' },
                    minutesStatus === 'requested'
                      ? 'AI 正在生成会议纪要…'
                      : minutesStatus === 'failed'
                        ? '会议纪要生成失败，可点击“重新生成纪要”重试。'
                        : '录音结束后会自动生成会议纪要；也可点击“重新生成纪要”。'
                  )),
          h('div', { className: 'lx-rec-controls' },
            active ? h('button', { className: 'lx-btn', type: 'button', onClick: togglePause }, rec.paused ? '继续' : '暂停') : null,
            active || stopping ? h('button', { className: 'lx-btn primary', type: 'button', onClick: stopRecording, disabled: stopping }, stopping ? '正在停止…' : '停止并保存') : null,
            (stopped || working) && activeTab === 'transcript' ? h('button', { className: 'lx-btn primary', type: 'button', onClick: () => insertTranscriptOnly(rec), disabled: working || !transcriptText }, '插入转写文字') : null,
            (stopped || working) && activeTab === 'minutes' ? h('button', { className: 'lx-btn primary', type: 'button', onClick: () => insertMinutesOnly(rec), disabled: working || !minutes }, '插入会议纪要') : null,
            (stopped || working) ? h('button', { className: 'lx-btn', type: 'button', onClick: () => insertTranscript(rec), disabled: working || !hasContent }, '插入完整记录') : null,
            (stopped || working) ? h('button', { className: 'lx-btn', type: 'button', onClick: () => askAiForRecording(rec), disabled: working || !transcriptText }, minutes ? '重新生成纪要' : '让 AI 写会议纪要') : null,
            stopped && (live.needsTranscribe || !transcriptText) ? h('button', { className: 'lx-btn', type: 'button', onClick: () => retranscribe({ ...rec, ...live, title: rec.title, hasAudio: live.hasAudio || true }) }, '补转写') : null,
            stopped && live.hasAudio ? h('button', { className: 'lx-btn', type: 'button', onClick: () => continueRecording(rec) }, '继续录音') : null,
            stopped ? h('button', {
              className: 'lx-btn', type: 'button',
              onClick: () => {
                setRec(null)
                setRecTab('transcript')
                setMinutesStatus('idle')
                lastMinutesKeyRef.current = ''
              }
            }, '开始新录音') : null
          ),
          (stopped || working) ? h('audio', { controls: true, preload: 'none', src: `${API}/recording/audio?id=${encodeURIComponent(rec.id)}`, style: { width: '100%' } }) : null
        )
      }

      function renderRecordingItem(record) {
        const note = notes.find((n) => n.id === record.noteId)
        return h('div', { className: 'lx-rec-item', key: record.id },
          h('div', { className: 'lx-rec-item-head' },
            h('button', {
              className: 'lx-rec-title-btn', type: 'button', title: '打开录音窗口查看文字和会议纪要',
              onClick: () => openRecordingView(record)
            }, record.title || '录音'),
            h('span', { className: 'lx-tag' }, recStatusLabel(record))
          ),
          h('div', { className: 'lx-rec-meta' },
            `${fmtDateTime(record.createdAt)} · ${fmtDuration(record.durationMs)}${note ? ` · ${note.title}` : ''}`
          ),
          record.transcript ? h('div', { className: 'lx-rec-preview' }, String(record.transcript).replace(/\s+/g, ' ').slice(0, 150)) : null,
          h('div', { className: 'lx-rec-actions' },
            record.minutes ? h('button', { className: 'lx-btn small', type: 'button', onClick: () => insertMinutesOnly(record) }, '插入纪要') : null,
            h('button', { className: 'lx-btn small', type: 'button', onClick: () => insertTranscript(record), disabled: !(record.transcript || record.minutes) }, '插入全部'),
            h('button', { className: 'lx-btn small', type: 'button', onClick: () => { openRecordingView(record); askAiForRecording(record) }, disabled: !record.transcript }, record.minutes ? '重新生成纪要' : 'AI 纪要'),
            record.hasAudio
              ? h('button', { className: 'lx-btn small', type: 'button', onClick: () => continueRecording(record) }, '继续录音')
              : null,
            (record.hasAudio && (record.needsTranscribe || !record.transcript))
              ? h('button', { className: 'lx-btn small', type: 'button', onClick: () => retranscribe(record) }, '补转写')
              : null,
            h('button', { className: 'lx-btn small danger', type: 'button', onClick: () => deleteRecordingRecord(record) }, '删除')
          ),
          record.hasAudio ? h('audio', { controls: true, preload: 'none', src: `${API}/recording/audio?id=${encodeURIComponent(record.id)}`, style: { width: '100%' } }) : null
        )
      }

      function renderRecorderPanel() {
        const active = rec && (rec.phase === 'recording' || rec.phase === 'stopping')
        const working = rec && (rec.phase === 'transcribing' || rec.phase === 'stopped')
        const sortedRecordings = [...recordings].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
        return h('aside', {
          ref: recElRef,
          className: `lx-rec${recBox.minimized ? ' minimized' : ''}`,
          style: boxStyle(recBox),
          'aria-label': '录音'
        },
          h('div', {
            className: 'lx-panel-head', title: '拖动标题栏移动窗口',
            onPointerDown: (e) => beginDrag(e, setRecBox, recElRef)
          },
            h('strong', null, '录音'),
            recBox.minimized && rec ? h('span', { className: 'lx-rec-status' }, recStatusLabel(rec.live || {}, rec.phase)) : null,
            h('div', { className: 'lx-panel-head-actions' },
              h('button', {
                className: 'lx-btn small', type: 'button',
                onClick: () => setRecBox((prev) => ({ ...prev, minimized: !prev.minimized }))
              }, recBox.minimized ? '展开' : '最小化'),
              h('button', { className: 'lx-btn small', type: 'button', onClick: closeRecorder }, '关闭')
            )
          ),
          h('div', { className: 'lx-rec-body' },
            recError ? h('div', { className: 'lx-error' }, recError) : null,
            rec ? renderCurrentRecorder() : null,
            h('div', { className: 'lx-rec-start' },
              h('div', { className: 'lx-field' },
                h('label', null, '录音标题'),
                h('input', { className: 'lx-input', value: recTitle, placeholder: '例如：项目周会', onChange: (e) => setRecTitle(e.target.value) })
              ),
              h('button', {
                className: 'lx-btn primary', type: 'button', onClick: startRecording,
                disabled: Boolean(active || (rec && rec.phase === 'transcribing'))
              }, active ? '录音进行中…' : (rec && rec.phase === 'transcribing' ? '转写进行中…' : '开始录音')),
              h('div', { className: 'lx-hint' },
                selectedNote
                  ? `将关联到当前笔记《${editor.title || '未命名笔记'}》`
                  : '当前没有打开笔记；录音会保存在录音库，可稍后选择插入。'
              )
            ),
            h('div', { className: 'lx-rec-library' },
              h('div', { className: 'lx-section-title' }, '录音库'),
              sortedRecordings.length
                ? sortedRecordings.map((item) => renderRecordingItem(item))
                : h('div', { className: 'lx-empty small' }, '还没有录音记录')
            )
          )
        )
      }

      // ---- settings modal -------------------------------------------------
      function renderSettingsModal() {
        const f = settingsForm
        if (!f) return null
        const update = (patch) => setSettingsForm({ ...f, ...patch })
        const protocol = f.protocol === '2pass' ? '2pass' : 'nano'
        const service = f.services[protocol]
        const updateService = (patch) => update({
          services: { ...f.services, [protocol]: { ...service, ...patch } }
        })
        return h('div', { className: 'lx-modal-mask', onMouseDown: (e) => { if (e.target === e.currentTarget) setModal(null) } },
          h('div', { className: 'lx-modal', role: 'dialog', 'aria-label': '灵犀笔记设置' },
            h('div', { className: 'lx-modal-head' },
              h('strong', null, '设置'),
              h('button', { className: 'lx-btn small', type: 'button', onClick: () => setModal(null) }, '关闭')
            ),
            h('div', { className: 'lx-section-title' }, '语音识别服务'),
            h('div', { className: 'lx-hint' }, '两种识别服务各自保存地址和 token；默认值来自安装时随包提供的配置，均只保存在本机，由本机服务连接语音识别，不会显示在界面或写入前端。'),
            h('div', { className: 'lx-grid-2' },
              h('div', { className: 'lx-field' },
                h('label', null, '识别协议'),
                h('select', { className: 'lx-select', value: f.protocol, onChange: (e) => update({ protocol: e.target.value }) },
                  h('option', { value: 'nano' }, 'Fun-ASR-Nano（支持说话人分离）'),
                  h('option', { value: '2pass' }, 'FunASR 2pass')
                )
              ),
              h('div', { className: 'lx-field' },
                h('label', null, '语种（Nano）'),
                h('input', { className: 'lx-input', value: f.language || '', onChange: (e) => update({ language: e.target.value }) })
              )
            ),
            h('div', { className: 'lx-field' },
              h('label', null, '服务地址（wss://…）'),
              h('input', { className: 'lx-input', value: service.url || '', placeholder: 'wss://主机:端口/', onChange: (e) => updateService({ url: e.target.value }) })
            ),
            h('div', { className: 'lx-field' },
              h('label', null, 'Token'),
              h('input', { className: 'lx-input', type: 'password', value: service.token || '', placeholder: service.tokenConfigured ? '已配置（留空保持不变）' : '请输入 token', onChange: (e) => updateService({ token: e.target.value }) }),
              h('label', { className: 'lx-check' },
                h('input', { type: 'checkbox', checked: Boolean(service.clearToken), onChange: (e) => updateService({ clearToken: e.target.checked }) }),
                '清除已保存的 token'
              )
            ),
            h('label', { className: 'lx-check' },
              h('input', { type: 'checkbox', checked: Boolean(service.tlsInsecure), onChange: (e) => updateService({ tlsInsecure: e.target.checked }) }),
              '允许自签名证书（内网测试用）'
            ),
            h('div', { className: 'lx-grid-3' },
              h('div', { className: 'lx-field' },
                h('label', null, '说话人阈值（0–1）'),
                h('input', { className: 'lx-input', type: 'number', step: '0.05', min: '0', max: '1', value: f.spkThreshold ?? 0.55, onChange: (e) => update({ spkThreshold: e.target.value }) })
              ),
              h('div', { className: 'lx-field' },
                h('label', null, '最大说话人数'),
                h('input', { className: 'lx-input', type: 'number', min: '1', max: '32', value: f.maxSpeakers ?? 8, onChange: (e) => update({ maxSpeakers: e.target.value }) })
              ),
              h('label', { className: 'lx-check', style: { marginTop: '19px' } },
                h('input', { type: 'checkbox', checked: f.punc !== false, onChange: (e) => update({ punc: e.target.checked }) }),
                '输出标点'
              )
            ),
            h('div', { className: 'lx-field' },
              h('label', null, '热词（逗号或换行分隔）'),
              h('textarea', { className: 'lx-textarea', rows: 2, value: f.hotwords || '', onChange: (e) => update({ hotwords: e.target.value }) })
            ),
            h('div', { className: 'lx-modal-actions' },
              h('button', { className: 'lx-btn', type: 'button', onClick: () => setModal(null) }, '取消'),
              h('button', { className: 'lx-btn primary', type: 'button', onClick: saveSettings, disabled: settingsBusy }, settingsBusy ? '保存中…' : '保存设置')
            ),
            h('div', { className: 'lx-section-title', style: { marginTop: '10px' } }, '分类管理'),
            h('div', { className: 'lx-cat-add' },
              h('input', { className: 'lx-input', placeholder: '新分类名称', value: newCategoryName, onChange: (e) => setNewCategoryName(e.target.value) }),
              h('button', { className: 'lx-btn', type: 'button', onClick: addCategory, disabled: !newCategoryName.trim() }, '添加分类')
            ),
            h('div', { className: 'lx-cat-list' },
              categories.length
                ? categories.map((cat) => h('div', { className: 'lx-cat-row', key: cat.id },
                    h('span', null, cat.name),
                    h('span', { className: 'lx-cat-count' }, `${notes.filter((n) => n.categoryId === cat.id).length} 篇`),
                    h('button', { className: 'lx-btn small', type: 'button', onClick: () => renameCategory(cat) }, '重命名'),
                    h('button', { className: 'lx-btn small danger', type: 'button', onClick: () => deleteCategoryConfirm(cat) }, '删除')
                  ))
                : h('div', { className: 'lx-hint' }, '还没有分类')
            )
          )
        )
      }

      return h('div', { className: 'lx-root', ref: rootRef },
        h('style', null, CSS),
        h('header', { className: 'lx-toolbar' },
          h('div', { className: 'lx-brand' },
            h('strong', null, '灵犀笔记'),
            h('small', null, '分类整理 · 录音转写 · AI 辅助')
          ),
          h('div', { className: 'lx-actions' },
            h('button', { className: 'lx-btn primary', type: 'button', onClick: createNote, title: '新建笔记' }, '＋ 新建'),
            h('button', { className: 'lx-btn', type: 'button', onClick: openRecorder }, rec && (rec.phase === 'recording' || rec.phase === 'stopping') ? '● 录音中' : '录音'),
            h('button', { className: 'lx-btn', type: 'button', onClick: openAiPanel }, 'AI 助手'),
            h('button', { className: 'lx-btn', type: 'button', onClick: openSettings }, '设置'),
            h('button', { className: 'lx-btn', type: 'button', onClick: exportAll }, '导出'),
            h('button', { className: 'lx-btn', type: 'button', onClick: importAll, disabled: importBusy }, importBusy ? '导入中…' : '导入')
          )
        ),
        !bundle
          ? h('div', { className: 'lx-empty' },
              loadError
                ? h('div', null,
                    h('div', null, `加载失败：${loadError}`),
                    h('button', { className: 'lx-btn', type: 'button', onClick: () => { setLoadError(''); refreshBundle().catch((e) => setLoadError(e?.message || '加载失败。')) } }, '重试')
                  )
                : '正在加载笔记…'
            )
          : h('div', { className: 'lx-main' },
              h('aside', { className: 'lx-side', 'aria-label': '笔记列表' },
                h('div', { className: 'lx-side-head' },
                  h('input', {
                    className: 'lx-search', placeholder: '搜索笔记、录音转写…', value: search,
                    onChange: (e) => setSearch(e.target.value), 'aria-label': '搜索笔记'
                  }),
                  h('div', { className: 'lx-filter-row' },
                    h('select', { className: 'lx-select', value: categoryFilter, onChange: (e) => setCategoryFilter(e.target.value), 'aria-label': '按分类筛选' },
                      h('option', { value: 'all' }, `全部分类（${notes.length}）`),
                      h('option', { value: 'uncategorized' }, '未分类'),
                      categories.map((cat) => h('option', { key: cat.id, value: cat.id }, `${cat.name}（${notes.filter((n) => n.categoryId === cat.id).length}）`))
                    ),
                    h('select', { className: 'lx-select', value: sortBy, onChange: (e) => setSortBy(e.target.value), 'aria-label': '排序方式' },
                      h('option', { value: 'created-desc' }, '创建日期 新→旧'),
                      h('option', { value: 'created-asc' }, '创建日期 旧→新'),
                      h('option', { value: 'updated-desc' }, '更新日期 新→旧'),
                      h('option', { value: 'title' }, '标题')
                    )
                  )
                ),
                h('div', { className: 'lx-note-list' },
                  visibleNotes.length
                    ? visibleNotes.map((note) => h('button', {
                        key: note.id, type: 'button',
                        className: `lx-note-item${note.id === selectedId ? ' active' : ''}`,
                        onClick: () => selectNote(note.id)
                      },
                        h('div', { className: 'lx-note-title' }, note.title || '未命名笔记'),
                        h('div', { className: 'lx-note-meta' },
                          h('span', null, fmtDateTime(note.createdAt)),
                          h('span', { className: 'lx-tag' }, categoryName(note.categoryId))
                        ),
                        h('div', { className: 'lx-snippet' }, snippetOf(note))
                      ))
                    : h('div', { className: 'lx-empty small' }, search.trim() ? '没有匹配的笔记' : '这里还没有笔记')
                )
              ),
              h('section', { className: 'lx-editor', 'aria-label': '笔记编辑' },
                selectedNote
                  ? h(React.Fragment, null,
                      h('div', { className: 'lx-editor-head' },
                        h('input', {
                          className: 'lx-title-input', value: editor.title, placeholder: '笔记标题',
                          onChange: (e) => changeEditor({ title: e.target.value }), 'aria-label': '笔记标题'
                        }),
                        h('div', { className: 'lx-editor-meta' },
                          h('select', {
                            className: 'lx-select small', value: editor.categoryId || '',
                            onChange: (e) => changeEditor({ categoryId: e.target.value }), 'aria-label': '笔记分类'
                          },
                            h('option', { value: '' }, '未分类'),
                            categories.map((cat) => h('option', { key: cat.id, value: cat.id }, cat.name))
                          ),
                          h('span', null, `创建于 ${fmtDateTime(selectedNote.createdAt)}`),
                          h('span', null, saving ? '正在保存…' : dirty ? '有未保存更改' : '已保存'),
                          h('button', { className: 'lx-btn small', type: 'button', onClick: () => setPreviewMode((v) => !v) }, previewMode ? '编辑' : '预览'),
                          h('button', { className: 'lx-btn small', type: 'button', onClick: exportCurrentMarkdown }, '导出 Markdown'),
                          h('button', { className: 'lx-btn small danger', type: 'button', onClick: deleteCurrentNote }, '删除')
                        )
                      ),
                      noteRecordingLinks.length
                        ? h('div', { className: 'lx-linked' },
                            h('span', { className: 'lx-linked-label' }, '录音链接（点击打开）'),
                            noteRecordingLinks.map((item) => h('button', {
                              className: 'lx-linked-link', type: 'button', key: item.id,
                              title: '调出录音窗口并打开当前录音和文本',
                              onClick: () => openRecordingView(item)
                            }, `录音：${item.title || '录音'}`))
                          )
                        : null,
                      previewMode
                        ? renderNotePreview(editor.content)
                        : h('textarea', {
                            className: 'lx-content', value: editor.content, placeholder: '开始写笔记…',
                            onChange: (e) => changeEditor({ content: e.target.value }), spellCheck: false, 'aria-label': '笔记正文'
                          })
                    )
                  : h('div', { className: 'lx-empty' }, '选择或新建一篇笔记开始记录')
              )
            ),
        recOpen ? renderRecorderPanel() : null,
        h('aside', {
          ref: aiElRef,
          className: `lx-ai${aiBox.minimized ? ' minimized' : ''}`,
          style: { ...boxStyle(aiBox), display: aiOpen ? 'flex' : 'none' },
          'aria-label': 'AI 助手'
        },
          h('div', {
            className: 'lx-ai-head', title: '拖动标题栏移动窗口',
            onPointerDown: (e) => beginDrag(e, setAiBox, aiElRef)
          },
            h('strong', null, 'AI 助手'),
            h('small', null,
              selectedNote
                ? `当前笔记：${editor.title || '未命名笔记'}${aiHint ? ` · ${aiHint}` : ''}`
                : (aiHint || '基于 BISHENG 会话')
            ),
            h('div', { className: 'lx-panel-head-actions' },
              h('button', {
                className: 'lx-btn small', type: 'button', disabled: aiBusy,
                title: '在本工作台新建一个 AI 对话',
                onClick: startNewConversation
              }, aiBusy ? '新建中…' : '新建对话'),
              h('button', {
                className: 'lx-btn small', type: 'button',
                onClick: () => setAiBox((prev) => ({ ...prev, minimized: !prev.minimized }))
              }, aiBox.minimized ? '展开' : '最小化'),
              h('button', { className: 'lx-btn small', type: 'button', onClick: () => setAiOpen(false) }, '关闭')
            )
          ),
          h('div', { className: 'lx-ai-quick' },
            h('button', {
              className: 'lx-btn small', type: 'button', disabled: aiBusy || !selectedNote,
              title: selectedNote ? `读取当前笔记：${editor.title || '未命名笔记'}` : '先选择或新建一篇笔记',
              onClick: askAiAboutNote
            }, '读取当前笔记'),
            h('button', {
              className: 'lx-btn small', type: 'button', disabled: aiBusy,
              title: '列出最近的历史笔记并搜索相关内容',
              onClick: askAiHistory
            }, '查询历史笔记')
          ),
          h('div', { className: 'lx-ai-body' },
            hasSession
              ? null
              : h('div', { className: 'lx-ai-empty' },
                  h('h3', null, '让 AI 参与笔记工作'),
                  h('p', null, '可以让 AI 读取当前笔记和历史笔记，做搜索问答、整理归纳，或根据录音转写给会议纪要。对话前需要选择一个资料文件夹作为会话工作区，取消不会影响笔记。'),
                  aiHint ? h('p', null, aiHint) : null,
                  h('button', {
                    className: 'lx-btn primary', type: 'button', disabled: aiBusy,
                    onClick: async () => { setAiOpen(true); await ensureConversation() }
                  }, aiBusy ? '正在打开…' : '开始对话'),
                  h('button', { className: 'lx-btn', type: 'button', onClick: askAiAboutNote, disabled: aiBusy }, '先整理当前笔记')
                ),
            h('div', { className: 'lx-ai-conv', style: { display: hasSession ? 'flex' : 'none' } }, conversation)
          )
        ),
        aiOpen ? null : h('button', {
          className: 'lx-fab', type: 'button', title: '打开 AI 助手', 'aria-label': '打开 AI 助手',
          onClick: openAiPanel
        }, 'AI'),
        modal === 'settings' ? renderSettingsModal() : null,
        toast ? h('div', { className: 'lx-toast', role: 'status' }, toast) : null
      )
    }

    class PanelErrorBoundary extends React.Component {
      constructor(props) {
        super(props)
        this.state = { error: null }
      }
      static getDerivedStateFromError(error) {
        return { error }
      }
      componentDidCatch(error) {
        console.error('[lingxi-notes] 工作台面板异常', error)
      }
      render() {
        if (!this.state.error) return this.props.children
        return h('div', { className: 'lx-root lx-fatal' },
          h('style', null, CSS),
          h('div', { className: 'lx-fatal-card' },
            h('h2', null, '灵犀笔记界面遇到问题'),
            h('p', null, '笔记和录音数据仍保存在本机，没有丢失。可以点击“重试”；如果仍无法显示，请点击“重新加载工作台”。'),
            h('p', { className: 'lx-error' }, String(this.state.error?.message || this.state.error || '未知错误')),
            h('div', { className: 'lx-fatal-actions' },
              h('button', { className: 'lx-btn primary', type: 'button', onClick: () => this.setState({ error: null }) }, '重试'),
              h('button', { className: 'lx-btn', type: 'button', onClick: () => window.location.reload() }, '重新加载工作台')
            )
          )
        )
      }
    }

    function apply(ctx) {
      ctx.effect(() => ctx.desktopWorkbenches.register({
        repository: 'https://github.com/wocall88/lingxi-notes-workbench',
        title: '灵犀笔记',
        panelTitle: '灵犀笔记',
        description: '个人本地笔记工作台：分类整理、录音实时转写，配合 BISHENG AI 生成会议纪要、整理归纳与笔记问答。',
        customFrame: true
      }, (props) => h(PanelErrorBoundary, null, h(Panel, { ...props, pluginCtx: ctx }))))
    }

    return { apply, inject: ['desktopWorkbenches', 'sessions', 'conversation'] }
  }
})

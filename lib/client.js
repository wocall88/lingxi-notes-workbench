/* 灵犀笔记 · single-file workbench client */
window.__ModuleLoader__.load({
  id: 'lingxi-notes-workbench',
  factory: (require) => {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useRef, useMemo, useCallback } = React

    const API = '/api/lingxi-notes'
    const EMPTY_EDITOR = { title: '', content: '', categoryId: '' }

    const CSS = `.lx-root{
  --lx-bg:#F5F5F7;--lx-card:#FFFFFF;--lx-sidebar:rgba(246,246,248,.86);
  --lx-text:#1D1D1F;--lx-text-2:#6E6E73;--lx-text-3:#8E8E93;
  --lx-line:rgba(60,60,67,.14);--lx-line-2:rgba(60,60,67,.22);
  --lx-fill:#F2F2F7;--lx-fill-2:#E8E8ED;
  --lx-accent:#007AFF;--lx-accent-soft:rgba(0,122,255,.12);--lx-accent-text:#0A6CD6;
  --lx-danger:#FF3B30;--lx-danger-soft:rgba(255,59,48,.12);--lx-warn:#C26A00;--lx-success:#34C759;
  --lx-shadow-1:0 1px 2px rgba(0,0,0,.05);
  --lx-shadow-2:0 10px 30px rgba(0,0,0,.12);
  --lx-shadow-3:0 24px 64px rgba(0,0,0,.22);
  --lx-radius:12px;--lx-radius-lg:18px;
  position:relative;display:flex;flex-direction:column;width:100%;height:100%;min-width:0;min-height:0;box-sizing:border-box;overflow:hidden;container-type:inline-size;
  background:var(--lx-bg);color:var(--lx-text);
  font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang SC","Hiragino Sans GB","Helvetica Neue",Arial,sans-serif;
  font-size:13px;line-height:1.5;-webkit-font-smoothing:antialiased
}
@media (prefers-color-scheme:dark){
  .lx-root{
    --lx-bg:#000000;--lx-card:#1C1C1E;--lx-sidebar:rgba(28,28,30,.86);
    --lx-text:#F5F5F7;--lx-text-2:#A1A1A6;--lx-text-3:#8E8E93;
    --lx-line:rgba(255,255,255,.14);--lx-line-2:rgba(255,255,255,.22);
    --lx-fill:#2C2C2E;--lx-fill-2:#3A3A3C;
    --lx-accent:#0A84FF;--lx-accent-soft:rgba(10,132,255,.22);--lx-accent-text:#64B5FF;
    --lx-danger:#FF453A;--lx-danger-soft:rgba(255,69,58,.18);--lx-warn:#FF9F0A;
    --lx-shadow-1:0 1px 2px rgba(0,0,0,.4);
    --lx-shadow-2:0 10px 30px rgba(0,0,0,.5);
    --lx-shadow-3:0 24px 64px rgba(0,0,0,.6)
  }
}
.lx-root *{box-sizing:border-box}
.lx-root ::-webkit-scrollbar{width:9px;height:9px}
.lx-root ::-webkit-scrollbar-thumb{background:rgba(60,60,67,.26);border-radius:999px;border:2px solid transparent;background-clip:content-box}
.lx-root ::-webkit-scrollbar-thumb:hover{background:rgba(60,60,67,.42);background-clip:content-box}
.lx-root ::-webkit-scrollbar-track{background:transparent}

.lx-fatal{align-items:center;justify-content:center;padding:24px;background:var(--lx-bg)}
.lx-fatal-card{max-width:520px;width:100%;border:1px solid var(--lx-line);border-radius:var(--lx-radius-lg);padding:22px 24px;display:flex;flex-direction:column;gap:10px;background:var(--lx-card);box-shadow:var(--lx-shadow-2)}
.lx-fatal-card h2{margin:0;font-size:17px;font-weight:650;letter-spacing:-.01em}
.lx-fatal-card p{margin:0;font-size:13px;line-height:1.7;color:var(--lx-text-2);overflow-wrap:anywhere}
.lx-fatal-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}

.lx-toolbar{position:relative;display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:12px 18px;background:color-mix(in srgb,var(--lx-card) 84%,transparent);backdrop-filter:saturate(180%) blur(20px);-webkit-backdrop-filter:saturate(180%) blur(20px);border-bottom:1px solid var(--lx-line);flex:none;min-width:0;z-index:5}
.lx-brand{display:flex;align-items:baseline;gap:10px;min-width:0;margin-right:4px}
.lx-brand strong{font-size:17px;font-weight:650;letter-spacing:-.01em;white-space:nowrap}
.lx-brand small{color:var(--lx-text-3);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lx-icon{display:block;flex:none}
.lx-icon-btn{appearance:none;-webkit-appearance:none;width:28px;height:28px;padding:0;border-radius:999px;border:1px solid var(--lx-line);background:var(--lx-card);color:var(--lx-text-2);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex:none;box-shadow:var(--lx-shadow-1);transition:background .15s ease,color .15s ease,border-color .15s ease,transform .08s ease}
.lx-icon-btn:hover{background:var(--lx-fill);color:var(--lx-text)}
.lx-icon-btn:active{transform:scale(.94)}
.lx-icon-btn:focus-visible{outline:none;box-shadow:0 0 0 3px var(--lx-accent-soft)}
.lx-icon-btn.danger:hover{background:var(--lx-danger-soft);color:var(--lx-danger);border-color:rgba(255,59,48,.35)}
.lx-icon-btn:disabled{opacity:.45;cursor:default}
.lx-actions{display:flex;flex-wrap:wrap;gap:8px;margin-left:auto;align-items:center}

.lx-btn{appearance:none;-webkit-appearance:none;border:1px solid var(--lx-line-2);background:var(--lx-card);color:var(--lx-text);border-radius:999px;padding:7px 14px;font-size:13px;font-weight:500;line-height:1.2;cursor:pointer;white-space:nowrap;flex:none;display:inline-flex;align-items:center;gap:6px;font-family:inherit;box-shadow:var(--lx-shadow-1);transition:background .15s ease,transform .08s ease,box-shadow .15s ease,border-color .15s ease,color .15s ease}
.lx-btn:hover{background:var(--lx-fill)}
.lx-btn:active{transform:scale(.98)}
.lx-btn:focus-visible{outline:none;box-shadow:0 0 0 3px var(--lx-accent-soft)}
.lx-btn.primary{background:var(--lx-accent);border-color:transparent;color:#fff;box-shadow:0 6px 16px rgba(0,122,255,.28)}
.lx-btn.primary:hover{background:var(--lx-accent);filter:brightness(1.07)}
.lx-btn.danger{color:var(--lx-danger);border-color:rgba(255,59,48,.28)}
.lx-btn.danger:hover{background:var(--lx-danger-soft)}
.lx-btn.small{padding:4px 10px;font-size:12px}
.lx-btn:disabled{opacity:.45;cursor:default;box-shadow:none;transform:none}

.lx-menu-wrap{position:relative;flex:none}
.lx-menu{position:absolute;right:0;top:calc(100% + 8px);z-index:26;min-width:210px;padding:6px;border-radius:14px;background:color-mix(in srgb,var(--lx-card) 92%,transparent);backdrop-filter:saturate(180%) blur(24px);-webkit-backdrop-filter:saturate(180%) blur(24px);border:1px solid var(--lx-line);box-shadow:var(--lx-shadow-3);display:flex;flex-direction:column;gap:2px}
.lx-menu-item{appearance:none;-webkit-appearance:none;border:none;background:transparent;color:var(--lx-text);text-align:left;border-radius:9px;padding:8px 10px;font-size:13px;font-family:inherit;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:12px;min-width:0}
.lx-menu-item:hover{background:var(--lx-accent-soft);color:var(--lx-accent-text)}
.lx-menu-item:disabled{opacity:.45;cursor:default}
.lx-menu-sep{height:1px;background:var(--lx-line);margin:4px 6px}
.lx-badge{font-size:11px;color:var(--lx-text-2);background:var(--lx-fill);border-radius:999px;padding:1px 8px;white-space:nowrap}

.lx-main{flex:1;min-height:0;min-width:0;display:grid;grid-template-columns:minmax(240px,300px) minmax(0,1fr)}
.lx-main.side-collapsed{grid-template-columns:minmax(0,1fr)}
.lx-main.side-collapsed .lx-side{display:none}
.lx-side{display:flex;flex-direction:column;min-height:0;min-width:0;border-right:1px solid var(--lx-line);background:var(--lx-sidebar);backdrop-filter:saturate(180%) blur(20px);-webkit-backdrop-filter:saturate(180%) blur(20px)}
.lx-side-head{padding:14px 14px 10px;display:flex;flex-direction:column;gap:10px;border-bottom:1px solid var(--lx-line);flex:none}
.lx-filter-row{display:flex;gap:8px;min-width:0}
.lx-search,.lx-input,.lx-select,.lx-textarea{width:100%;min-width:0;border:1px solid var(--lx-line-2);background:var(--lx-card);color:var(--lx-text);border-radius:10px;padding:7px 10px;font-size:13px;font-family:inherit;outline:none;transition:border-color .15s ease,box-shadow .15s ease}
.lx-search::placeholder,.lx-input::placeholder{color:var(--lx-text-3)}
.lx-search:focus,.lx-input:focus,.lx-select:focus,.lx-textarea:focus{border-color:var(--lx-accent);box-shadow:0 0 0 3px var(--lx-accent-soft)}
.lx-select{flex:1;cursor:pointer}
.lx-select.small{width:auto;flex:none;padding:4px 8px;font-size:12px;border-radius:8px}
.lx-textarea{resize:vertical;min-height:56px;line-height:1.6}
.lx-note-list{flex:1;min-height:0;overflow-y:auto;padding:8px;display:flex;flex-direction:column;gap:2px}
.lx-note-item{display:block;width:100%;text-align:left;border:none;background:transparent;border-radius:10px;padding:9px 10px;cursor:pointer;color:inherit;font-family:inherit;transition:background .15s ease}
.lx-note-item:hover{background:var(--lx-fill)}
.lx-note-item.active{background:var(--lx-accent-soft)}
.lx-note-item.active .lx-note-title{color:var(--lx-accent-text)}
.lx-note-title{font-weight:600;font-size:13.5px;overflow-wrap:anywhere;word-break:break-word}
.lx-note-meta{display:flex;gap:6px;flex-wrap:wrap;align-items:center;font-size:11px;color:var(--lx-text-3);margin-top:3px}
.lx-tag{display:inline-block;background:var(--lx-fill);border:none;border-radius:999px;padding:1px 8px;font-size:11px;color:var(--lx-text-2);max-width:100%;overflow-wrap:anywhere}
.lx-snippet{color:var(--lx-text-2);font-size:12px;margin-top:4px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere;word-break:break-word}

.lx-editor{display:flex;flex-direction:column;min-width:0;min-height:0;background:var(--lx-card);margin:12px;border-radius:16px;box-shadow:var(--lx-shadow-1);overflow:hidden}
.lx-editor-head{padding:18px 22px 10px;display:flex;flex-direction:column;gap:8px;flex:none}
.lx-title-input{width:100%;min-width:0;border:none;outline:none;background:transparent;color:var(--lx-text);font-size:24px;font-weight:700;letter-spacing:-.02em;padding:2px 0;font-family:inherit}
.lx-title-input::placeholder{color:var(--lx-text-3)}
.lx-editor-meta{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;font-size:12px;color:var(--lx-text-3);min-width:0}
.lx-linked{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;padding:0 22px 10px;font-size:12px;color:var(--lx-text-2);flex:none;min-width:0}
.lx-linked-label{font-weight:600;color:var(--lx-text-3);white-space:nowrap}
.lx-linked-item{display:flex;flex-wrap:wrap;align-items:center;gap:6px;min-width:0;max-width:100%}
.lx-linked-item strong{font-weight:600;color:var(--lx-text);overflow-wrap:anywhere;min-width:0;max-width:220px}
.lx-linked-item audio{height:30px;max-width:100%}
.lx-linked-link{appearance:none;-webkit-appearance:none;border:none;background:var(--lx-accent-soft);color:var(--lx-accent-text);border-radius:999px;padding:3px 10px;font-size:12px;font-weight:500;cursor:pointer;font-family:inherit;max-width:100%;overflow-wrap:anywhere;text-align:left;transition:filter .15s ease}
.lx-linked-link:hover{filter:brightness(.96)}
.lx-content{flex:1;min-height:0;width:100%;resize:none;border:none;outline:none;background:transparent;color:var(--lx-text);padding:4px 22px 22px;font-family:inherit;font-size:14px;line-height:1.8;overflow-wrap:anywhere;white-space:pre-wrap}
.lx-preview{flex:1;min-height:0;width:100%;overflow-y:auto;padding:4px 22px 22px;font-size:14px;line-height:1.8;overflow-wrap:anywhere;word-break:break-word}
.lx-preview-line{min-height:1.6em;white-space:pre-wrap}
.lx-inline-rec-link{appearance:none;-webkit-appearance:none;border:none;background:transparent;color:var(--lx-accent);cursor:pointer;padding:0;font:inherit;text-decoration:underline;text-underline-offset:2px;font-family:inherit}
.lx-preview a{color:var(--lx-accent)}
.lx-md{overflow-wrap:anywhere}
.lx-md > :first-child{margin-top:0}
.lx-md > :last-child{margin-bottom:0}
.lx-md-h{margin:18px 0 10px;line-height:1.4;font-weight:700;letter-spacing:-.01em}
.lx-md-h1{font-size:22px;padding-bottom:6px;border-bottom:1px solid var(--lx-line)}
.lx-md-h2{font-size:18px}
.lx-md-h3{font-size:16px;font-weight:650;margin-top:16px}
.lx-md-h4,.lx-md-h5,.lx-md-h6{font-size:14.5px;font-weight:650;margin-top:14px}
.lx-md-p{margin:9px 0;line-height:1.8;white-space:pre-wrap}
.lx-md-list{margin:9px 0;padding-left:24px;display:flex;flex-direction:column;gap:5px}
.lx-md-list .lx-md-list{margin:5px 0 0}
.lx-md-list li{line-height:1.75;min-width:0}
.lx-md-list p{margin:0}
.lx-md-list p + p{margin-top:6px}
.lx-md-quote{margin:10px 0;padding:6px 14px;border-left:3px solid var(--lx-accent);background:var(--lx-accent-soft);border-radius:0 8px 8px 0;color:var(--lx-text-2)}
.lx-md-quote > :first-child{margin-top:0}
.lx-md-quote > :last-child{margin-bottom:0}
.lx-md-pre{margin:10px 0;padding:12px 14px;background:var(--lx-fill);border-radius:10px;overflow-x:auto;font-size:12.5px;line-height:1.65;white-space:pre;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.lx-md-pre code{font-family:inherit;font-size:inherit}
.lx-md-code-inline{background:var(--lx-fill);border-radius:5px;padding:1px 5px;font-size:12.5px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.lx-md-table-wrap{width:100%;overflow-x:auto;margin:10px 0}
.lx-md-table{border-collapse:collapse;width:100%;font-size:13px;line-height:1.65}
.lx-md-table th,.lx-md-table td{border:1px solid var(--lx-line);padding:6px 10px;text-align:left;vertical-align:top;min-width:60px}
.lx-md-table th{background:var(--lx-fill);font-weight:650}
.lx-md-img{max-width:100%;height:auto;border-radius:10px;margin:8px 0;display:block}
.lx-md del{color:var(--lx-text-3)}
.lx-md-muted{color:var(--lx-text-3)}
.lx-md-task{display:flex;align-items:flex-start;gap:6px;list-style:none;margin-left:-1.3em}
.lx-md-checkbox{margin:6px 0 0;flex:none}
.lx-md-task-body{flex:1;min-width:0}
.lx-md-task-body > :first-child{margin-top:0}

.lx-empty{padding:28px 18px;color:var(--lx-text-3);text-align:center;font-size:13px;overflow-wrap:anywhere}
.lx-empty.small{padding:14px 8px;font-size:12px}
.lx-hint{font-size:12px;color:var(--lx-text-2);line-height:1.6;overflow-wrap:anywhere}
.lx-hint.warn{color:var(--lx-warn)}
.lx-error{font-size:12px;color:var(--lx-danger);background:var(--lx-danger-soft);border:none;border-radius:10px;padding:8px 10px;overflow-wrap:anywhere}

.lx-panel-head{display:flex;align-items:center;gap:8px;padding:10px 14px;border-bottom:1px solid var(--lx-line);flex:none;cursor:move;user-select:none;background:color-mix(in srgb,var(--lx-card) 70%,transparent)}
.lx-panel-head strong{font-size:13.5px;font-weight:650;white-space:nowrap}
.lx-panel-tag{font-size:11px;font-weight:650;color:var(--lx-text-3);letter-spacing:.04em;white-space:nowrap}
.lx-rec-title-input{flex:1;min-width:0;border:1px solid transparent;background:transparent;color:var(--lx-text);font-size:13.5px;font-weight:650;font-family:inherit;border-radius:8px;padding:4px 8px;outline:none;transition:background .15s ease,border-color .15s ease,box-shadow .15s ease}
.lx-rec-title-input::placeholder{color:var(--lx-text-3);font-weight:500}
.lx-rec-title-input:hover{background:var(--lx-fill)}
.lx-rec-title-input:focus{background:var(--lx-card);border-color:var(--lx-accent);box-shadow:0 0 0 3px var(--lx-accent-soft)}
.lx-panel-head-actions{margin-left:auto;display:flex;gap:6px;flex:none}

.lx-rec{position:absolute;left:16px;bottom:16px;width:min(420px,calc(100% - 32px));height:min(540px,calc(100% - 80px));max-height:min(540px,calc(100% - 80px));display:flex;flex-direction:column;background:color-mix(in srgb,var(--lx-card) 90%,transparent);backdrop-filter:saturate(180%) blur(30px);-webkit-backdrop-filter:saturate(180%) blur(30px);border:1px solid var(--lx-line);border-radius:var(--lx-radius-lg);box-shadow:var(--lx-shadow-3);z-index:19;overflow:hidden}
.lx-rec-body{flex:1;min-height:0;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:12px}
.lx-rec-current{display:flex;flex-direction:column;gap:10px;border:1px solid var(--lx-line);border-radius:14px;padding:12px;background:var(--lx-card);min-width:0}
.lx-rec-head-row{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center;min-width:0}
.lx-rec-head-row strong{font-size:13px;font-weight:650;overflow-wrap:anywhere;min-width:0}
.lx-rec-status{font-size:11.5px;color:var(--lx-text-2);overflow-wrap:anywhere}
.lx-rec-time{margin-left:auto;font-variant-numeric:tabular-nums;font-size:13px;font-weight:650;white-space:nowrap}
.lx-transcript{flex:1;min-height:120px;max-height:240px;overflow-y:auto;background:var(--lx-fill);border:none;border-radius:12px;padding:10px 12px;font-size:13px;line-height:1.75;white-space:pre-wrap;overflow-wrap:anywhere;word-break:break-word}
.lx-transcript .partial{color:var(--lx-text-2);font-style:italic}
.lx-minutes{flex:1;min-height:120px;max-height:280px;overflow-y:auto;background:var(--lx-fill);border:none;border-radius:12px;padding:10px 12px;font-size:13px;line-height:1.75;overflow-wrap:anywhere;word-break:break-word}
.lx-minutes strong{display:block;font-size:12px;color:var(--lx-text-2);margin-bottom:4px}
.lx-minutes-body{white-space:pre-wrap}
.lx-tabs{display:flex;gap:2px;padding:3px;background:var(--lx-fill);border-radius:10px;flex:none}
.lx-tab{appearance:none;-webkit-appearance:none;border:none;background:transparent;color:var(--lx-text-2);padding:6px 12px;font-size:12.5px;font-weight:500;font-family:inherit;cursor:pointer;border-radius:8px;flex:1;min-width:0;text-align:center;transition:background .15s ease,color .15s ease,box-shadow .15s ease}
.lx-tab:hover{color:var(--lx-text)}
.lx-tab.active{background:var(--lx-card);color:var(--lx-text);font-weight:650;box-shadow:var(--lx-shadow-1)}
.lx-rec-controls{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.lx-rec-start{display:flex;flex-direction:column;gap:10px}
.lx-section-title{font-size:11px;font-weight:650;color:var(--lx-text-3);letter-spacing:.06em}
.lx-rec-library{display:flex;flex-direction:column;gap:8px}
.lx-rec-item{border:1px solid var(--lx-line);border-radius:14px;padding:10px 12px;display:flex;flex-direction:column;gap:6px;background:var(--lx-card);min-width:0}
.lx-rec-item-head{display:flex;gap:8px;align-items:center;min-width:0}
.lx-rec-item-head strong{font-size:13px;font-weight:650;overflow-wrap:anywhere;min-width:0}
.lx-rec-title-btn{appearance:none;-webkit-appearance:none;border:none;background:transparent;padding:0;font:inherit;font-size:13px;font-weight:650;color:var(--lx-text);cursor:pointer;text-align:left;overflow-wrap:anywhere;min-width:0}
.lx-rec-title-btn:hover{color:var(--lx-accent);text-decoration:underline}
.lx-rec-meta{font-size:11.5px;color:var(--lx-text-3);overflow-wrap:anywhere}
.lx-rec-preview{font-size:12px;color:var(--lx-text-2);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.lx-rec-actions{display:flex;flex-wrap:wrap;gap:6px}
.lx-rec-item audio{width:100%;height:32px}

.lx-field{display:flex;flex-direction:column;gap:5px;min-width:0}
.lx-field label{font-size:12px;color:var(--lx-text-2)}
.lx-check{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;color:var(--lx-text);cursor:pointer;overflow-wrap:anywhere}
.lx-grid-2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.lx-grid-3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}

.lx-modal-mask{position:absolute;inset:0;background:rgba(0,0,0,.28);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:20px;z-index:30}
.lx-modal{width:min(620px,100%);max-height:100%;overflow-y:auto;background:color-mix(in srgb,var(--lx-card) 94%,transparent);backdrop-filter:saturate(180%) blur(30px);-webkit-backdrop-filter:saturate(180%) blur(30px);border:1px solid var(--lx-line);border-radius:20px;padding:18px 20px;box-shadow:var(--lx-shadow-3);display:flex;flex-direction:column;gap:12px}
.lx-sheet{width:min(780px,100%);max-height:min(680px,100%)}
.lx-modal-head{display:flex;align-items:center;gap:10px;min-width:0}
.lx-modal-head strong{font-size:16px;font-weight:650;letter-spacing:-.01em}
.lx-modal-head .lx-btn{margin-left:auto}
.lx-modal-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:4px}
.lx-lib-list{flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding-right:2px}
.lx-cat-add{display:flex;gap:8px}
.lx-cat-list{display:flex;flex-direction:column;gap:6px}
.lx-cat-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;border:1px solid var(--lx-line);border-radius:10px;padding:7px 10px;font-size:13px;background:var(--lx-card)}
.lx-cat-row > span:first-child{font-weight:600;overflow-wrap:anywhere;min-width:0}
.lx-cat-count{margin-left:auto;font-size:11.5px;color:var(--lx-text-3);white-space:nowrap}

.lx-ai{position:absolute;right:16px;bottom:16px;width:min(440px,calc(100% - 32px));height:min(640px,calc(100% - 80px));min-height:260px;display:flex;flex-direction:column;background:color-mix(in srgb,var(--lx-card) 90%,transparent);backdrop-filter:saturate(180%) blur(30px);-webkit-backdrop-filter:saturate(180%) blur(30px);border:1px solid var(--lx-line);border-radius:var(--lx-radius-lg);box-shadow:var(--lx-shadow-3);z-index:20;overflow:hidden}
.lx-ai-head{display:flex;align-items:center;gap:8px;padding:10px 14px;border-bottom:1px solid var(--lx-line);flex:none;min-width:0;cursor:move;user-select:none;background:color-mix(in srgb,var(--lx-card) 70%,transparent)}
.lx-ai-head strong{font-size:13.5px;font-weight:650;white-space:nowrap}
.lx-ai-head small{color:var(--lx-text-2);font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.lx-ai-head .lx-panel-head-actions{margin-left:auto;display:flex;gap:6px;flex:none}
.lx-ai-body{flex:1;min-height:0;min-width:0;display:flex;flex-direction:column}
.lx-ai-conv{flex:1;min-height:0;min-width:0;display:flex;flex-direction:column}
.lx-ai-conv > div{flex:1;min-height:0;min-width:0}
.lx-ai-empty{flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px;gap:10px;color:var(--lx-text-2);overflow-y:auto}
.lx-ai-empty h3{margin:0;font-size:15px;font-weight:650;color:var(--lx-text)}
.lx-ai-empty p{margin:0;font-size:12.5px;line-height:1.65;max-width:300px;overflow-wrap:anywhere}
.lx-fab{position:absolute;right:18px;bottom:18px;width:56px;height:56px;border-radius:50%;border:none;background:var(--lx-accent);color:#fff;font-weight:650;font-size:14px;box-shadow:0 10px 26px rgba(0,122,255,.36);cursor:pointer;z-index:12;display:flex;align-items:center;justify-content:center;font-family:inherit;transition:transform .12s ease,filter .15s ease}
.lx-fab:hover{filter:brightness(1.07)}
.lx-fab:active{transform:scale(.95)}
.lx-rec.minimized,.lx-ai.minimized{width:min(320px,calc(100% - 32px));height:auto;max-height:none;min-height:0}
.lx-rec.minimized .lx-rec-body,.lx-ai.minimized .lx-ai-body{display:none}
.lx-ai.docked{left:auto;right:0;top:var(--lx-toolbar-h,56px);bottom:0;width:min(420px,calc(100% - 260px));height:auto;max-height:none;min-height:0;border-radius:0;border-left:1px solid var(--lx-line);border-top:none;border-bottom:none;border-right:none;box-shadow:var(--lx-shadow-2);z-index:21}
.lx-ai.docked .lx-ai-head{cursor:default}
.lx-ai.docked.minimized{top:var(--lx-toolbar-h,56px);bottom:auto;height:auto;max-height:none;width:min(280px,calc(100% - 32px));border:1px solid var(--lx-line);border-right:none;border-top:none;border-radius:0 0 0 var(--lx-radius)}
.lx-root.ai-docked .lx-main{margin-right:var(--lx-ai-w,360px);transition:margin-right .18s ease}
.lx-icon-btn[aria-pressed="true"]{background:var(--lx-accent-soft);color:var(--lx-accent-text);border-color:transparent}
.lx-ai-resize{position:absolute;z-index:4;touch-action:none}
.lx-ai-resize-left{left:0;top:10px;bottom:10px;width:10px;cursor:ew-resize}
.lx-ai-resize-top{top:0;left:10px;right:10px;height:10px;cursor:ns-resize}
.lx-ai-resize-corner{top:0;left:0;width:18px;height:18px;cursor:nwse-resize}
.lx-ai-resize-right{right:0;top:10px;bottom:10px;width:10px;cursor:ew-resize}
.lx-ai-resize-left:hover,.lx-ai-resize-top:hover,.lx-ai-resize-right:hover,.lx-ai-resize-corner:hover{background:var(--lx-accent-soft)}
.lx-ai-resize-corner:hover{border-bottom-right-radius:8px}
.lx-toast{position:absolute;left:50%;bottom:20px;transform:translateX(-50%);max-width:calc(100% - 32px);background:rgba(28,28,30,.88);color:#fff;border-radius:999px;padding:9px 18px;font-size:12.5px;z-index:40;box-shadow:var(--lx-shadow-2);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);overflow-wrap:anywhere;text-align:center}
@container (max-width:760px){
  .lx-main{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(150px,38%) minmax(0,1fr)}
  .lx-main.side-collapsed{grid-template-rows:minmax(0,1fr)}
  .lx-side{border-right:none;border-bottom:1px solid var(--lx-line)}
  .lx-brand small{display:none}
  .lx-title-input{font-size:20px}
  .lx-editor{margin:8px}
  .lx-grid-3{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@container (max-width:520px){
  .lx-grid-2,.lx-grid-3{grid-template-columns:minmax(0,1fr)}
  .lx-ai{right:8px;bottom:8px;width:calc(100% - 16px);height:calc(100% - 62px)}
  .lx-rec{left:8px;bottom:8px;width:calc(100% - 16px);height:calc(100% - 62px);max-height:calc(100% - 62px)}
  .lx-toolbar{padding:10px 12px}
  .lx-editor-head{padding:14px 14px 8px}
  .lx-content,.lx-preview{padding:2px 14px 16px}
  .lx-linked{padding:0 14px 8px}
}`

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
    const ICON_PATHS = {
      minus: ['M3.5 8h9'],
      close: ['M4.25 4.25l7.5 7.5', 'M11.75 4.25l-7.5 7.5'],
      chevronUp: ['M4 10l4-4 4 4'],
      chevronDown: ['M4 6l4 4 4-4'],
      sidebar: ['M2.5 3.25h11a.75.75 0 0 1 .75.75v8a.75.75 0 0 1-.75.75h-11a.75.75 0 0 1-.75-.75V4a.75.75 0 0 1 .75-.75Z', 'M6 3.25v9.5'],
      sidebarRight: ['M2.5 3.25h11a.75.75 0 0 1 .75.75v8a.75.75 0 0 1-.75.75h-11a.75.75 0 0 1-.75-.75V4a.75.75 0 0 1 .75-.75Z', 'M10 3.25v9.5']
    }
    function icon(name, size = 14) {
      return h('svg', {
        className: 'lx-icon', width: size, height: size, viewBox: '0 0 16 16', fill: 'none',
        stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true'
      }, (ICON_PATHS[name] || []).map((d, index) => h('path', { key: index, d })))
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

    // ---- lightweight Markdown renderer (notes preview) ------------------
    function mdNormalize(source) {
      return String(source ?? '').replace(/\r\n?/g, '\n')
    }

    function mdIsHr(line) {
      return /^ {0,3}(?:(?:\*\s*){3,}|(?:-\s*){3,}|(?:_\s*){3,})$/.test(line)
    }

    function mdMatchHeading(line) {
      const spaced = line.match(/^ {0,3}(#{1,6})\s+(.*)$/)
      if (spaced) return { level: spaced[1].length, text: spaced[2].replace(/\s+#+\s*$/, '').trim() }
      const tight = line.match(/^ {0,3}(#{1,6})([^\s#].*)$/)
      if (tight) return { level: tight[1].length, text: tight[2].replace(/\s+#+\s*$/, '').trim() }
      return null
    }

    function mdFenceMatch(line) {
      return line.match(/^ {0,3}(`{3,}|~{3,})[ \t]*(.*)$/)
    }

    function mdMatchListItem(line) {
      let m = line.match(/^(\s*)([-+*])(\s+)(.*)$/)
      if (m) return { indent: m[1].length, ordered: false, marker: m[2], content: m[4], contentIndent: m[1].length + 1 + m[3].length }
      m = line.match(/^(\s*)(\d{1,9})([.)])(\s+)(.*)$/)
      if (m) return { indent: m[1].length, ordered: true, marker: m[2] + m[3], content: m[5], contentIndent: m[1].length + m[2].length + 1 + m[4].length }
      return null
    }

    function mdDedent(line, maxIndent) {
      let count = 0
      while (count < maxIndent && line[count] === ' ') count += 1
      return line.slice(count)
    }

    function mdSplitTableRow(line) {
      let text = line.trim()
      if (text.startsWith('|')) text = text.slice(1)
      if (text.endsWith('|') && !text.endsWith('\\|')) text = text.slice(0, -1)
      const cells = []
      let current = ''
      for (let i = 0; i < text.length; i++) {
        const ch = text[i]
        if (ch === '\\' && text[i + 1] === '|') {
          current += '|'
          i += 1
          continue
        }
        if (ch === '|') {
          cells.push(current.trim())
          current = ''
          continue
        }
        current += ch
      }
      cells.push(current.trim())
      return cells
    }

    function mdTableAlign(line) {
      const cells = mdSplitTableRow(line)
      if (!cells.length || !cells.every((cell) => /^:?-{3,}:?$/.test(cell))) return null
      return cells.map((cell) => {
        if (cell.startsWith(':') && cell.endsWith(':')) return 'center'
        if (cell.endsWith(':')) return 'right'
        if (cell.startsWith(':')) return 'left'
        return 'left'
      })
    }

    function mdBlockStarts(lines, index) {
      const line = lines[index]
      if (!line || !line.trim()) return true
      if (mdFenceMatch(line)) return true
      if (mdMatchHeading(line)) return true
      if (mdIsHr(line)) return true
      if (/^ {0,3}>/.test(line)) return true
      if (mdMatchListItem(line)) return true
      if (line.includes('|') && index + 1 < lines.length && mdTableAlign(lines[index + 1])) return true
      return false
    }

    function mdFindEmphasisClose(text, from, marker) {
      const ch = marker[0]
      const length = marker.length
      for (let i = from; i <= text.length - length; i++) {
        if (text[i] === '\\') { i += 1; continue }
        if (length === 1 && text[i] === '`') {
          let run = 1
          while (text[i + run] === '`') run += 1
          const close = text.indexOf('`'.repeat(run), i + run)
          if (close !== -1) { i = close + run - 1; continue }
        }
        if (length === 1 && (text.startsWith(ch.repeat(3), i) || text.startsWith(ch.repeat(2), i))) {
          const inner = text.startsWith(ch.repeat(3), i) ? ch.repeat(3) : ch.repeat(2)
          const end = mdFindEmphasisClose(text, i + inner.length, inner)
          if (end !== -1) { i = end + inner.length - 1; continue }
        }
        if (text.startsWith(marker, i)) {
          if (i === from) continue
          const before = text[i - 1] || ''
          if (!before || /\s/.test(before)) continue
          if (ch === '_') {
            const after = text[i + length] || ''
            if (/[A-Za-z0-9]/.test(after)) continue
          }
          return i
        }
      }
      return -1
    }

    function mdParseLink(text, start) {
      let i = start + 1
      let depth = 1
      while (i < text.length) {
        if (text[i] === '\\') { i += 2; continue }
        if (text[i] === '[') depth += 1
        else if (text[i] === ']') {
          depth -= 1
          if (depth === 0) break
        }
        i += 1
      }
      if (text[i] !== ']' || text[i + 1] !== '(') return null
      const label = text.slice(start + 1, i)
      let j = i + 2
      let parens = 1
      while (j < text.length) {
        if (text[j] === '\\') { j += 2; continue }
        if (text[j] === '(') parens += 1
        else if (text[j] === ')') {
          parens -= 1
          if (parens === 0) break
        }
        j += 1
      }
      if (text[j] !== ')') return null
      const raw = text.slice(i + 2, j).trim()
      let url = raw
      let title = ''
      const angle = raw.match(/^<([^>]*)>(?:\s+["'](.*?)["'])?$/)
      if (angle) {
        url = angle[1]
        title = angle[2] || ''
      } else {
        const titled = raw.match(/^(\S+)\s+["'(](.*?)["')]$/)
        if (titled) {
          url = titled[1]
          title = titled[2] || ''
        }
      }
      url = url.replace(/\\([()\\])/g, '$1')
      return { label, url, title, end: j + 1 }
    }

    function mdRenderLink(parsed, context, key) {
      const label = mdRenderInline(parsed.label, context)
      const title = parsed.title || undefined
      const url = parsed.url || ''
      if (url.startsWith('lingxi-recording://')) {
        const recId = url.slice('lingxi-recording://'.length)
        return h('button', {
          key, type: 'button', className: 'lx-inline-rec-link', title: '点击打开录音窗口',
          onClick: () => { if (context.openRecording) context.openRecording(recId) }
        }, label)
      }
      if (/^https?:\/\//i.test(url)) {
        return h('a', { key, href: url, target: '_blank', rel: 'noreferrer', title }, label)
      }
      if (/^mailto:/i.test(url)) return h('a', { key, href: url, title }, label)
      return h('span', { key, className: 'lx-md-muted' }, label, `（${url}）`)
    }

    function mdRenderImage(parsed, context, key) {
      const url = parsed.url || ''
      if (/^(https?:\/\/|data:image\/(?:png|jpe?g|gif|webp|svg\+xml);base64,)/i.test(url)) {
        return h('img', {
          key, className: 'lx-md-img', src: url, alt: parsed.label || '',
          title: parsed.title || undefined, loading: 'lazy'
        })
      }
      return h('span', { key, className: 'lx-md-muted' }, `[图片：${parsed.label || url}]`)
    }

    function mdRenderInline(source, context) {
      const text = String(source ?? '')
      const nodes = []
      let buffer = ''
      let uid = 0
      const nextKey = () => `mdi-${uid++}`
      const flush = () => { if (buffer) { nodes.push(buffer); buffer = '' } }
      const pushNode = (node) => { flush(); nodes.push(node) }
      let i = 0
      while (i < text.length) {
        const ch = text[i]
        if (ch === '\\' && i + 1 < text.length && /[\\`*_{}\[\]()#+\-.!|~<>]/.test(text[i + 1])) {
          buffer += text[i + 1]
          i += 2
          continue
        }
        if (ch === '\n') {
          pushNode(h('br', { key: nextKey() }))
          i += 1
          continue
        }
        if (ch === '`') {
          let run = 1
          while (text[i + run] === '`') run += 1
          const fence = '`'.repeat(run)
          const close = text.indexOf(fence, i + run)
          if (close !== -1) {
            let code = text.slice(i + run, close)
            if (code.length > 1 && code.startsWith(' ') && code.endsWith(' ') && code.trim()) code = code.slice(1, -1)
            pushNode(h('code', { key: nextKey(), className: 'lx-md-code-inline' }, code))
            i = close + run
            continue
          }
        }
        if (ch === '!' && text[i + 1] === '[') {
          const parsed = mdParseLink(text, i + 1)
          if (parsed) {
            pushNode(mdRenderImage(parsed, context, nextKey()))
            i = parsed.end
            continue
          }
        }
        if (ch === '[') {
          const parsed = mdParseLink(text, i)
          if (parsed) {
            pushNode(mdRenderLink(parsed, context, nextKey()))
            i = parsed.end
            continue
          }
        }
        if (ch === '<') {
          const close = text.indexOf('>', i + 1)
          if (close > i) {
            const inner = text.slice(i + 1, close)
            if (/^https?:\/\/[^\s<>]+$/i.test(inner)) {
              pushNode(h('a', { key: nextKey(), href: inner, target: '_blank', rel: 'noreferrer' }, inner))
              i = close + 1
              continue
            }
          }
        }
        if (ch === '~' && text[i + 1] === '~') {
          const close = text.indexOf('~~', i + 2)
          if (close > i + 2) {
            pushNode(h('del', { key: nextKey() }, mdRenderInline(text.slice(i + 2, close), context)))
            i = close + 2
            continue
          }
        }
        if (ch === '*' || ch === '_') {
          const marker = text.startsWith(ch.repeat(3), i) ? ch.repeat(3) : text.startsWith(ch.repeat(2), i) ? ch.repeat(2) : ch
          if (ch === '_' && i > 0 && /[A-Za-z0-9]/.test(text[i - 1])) {
            buffer += ch
            i += 1
            continue
          }
          const afterOpen = text[i + marker.length]
          if (afterOpen && !/\s/.test(afterOpen)) {
            const close = mdFindEmphasisClose(text, i + marker.length, marker)
            if (close !== -1) {
              const inner = text.slice(i + marker.length, close)
              if (inner.trim()) {
                let node = mdRenderInline(inner, context)
                if (marker.length === 3) node = h('strong', { key: nextKey() }, h('em', null, node))
                else if (marker.length === 2) node = h('strong', { key: nextKey() }, node)
                else node = h('em', { key: nextKey() }, node)
                pushNode(node)
                i = close + marker.length
                continue
              }
            }
          }
        }
        if ((ch === 'h' || ch === 'H') && (i === 0 || !/[A-Za-z0-9]/.test(text[i - 1]))) {
          const match = text.slice(i).match(/^https?:\/\/[A-Za-z0-9\-._~:/?#@!$&'()*+,;=%]+/i)
          if (match) {
            let url = match[0]
            let suffix = ''
            while (/[.,;:!?，。；：！？、）】》”’"')\]]$/.test(url)) {
              suffix = url.slice(-1) + suffix
              url = url.slice(0, -1)
            }
            if (url.length > 'https://'.length) {
              pushNode(h('a', { key: nextKey(), href: url, target: '_blank', rel: 'noreferrer' }, url))
              if (suffix) buffer += suffix
              i += match[0].length
              continue
            }
          }
        }
        buffer += ch
        i += 1
      }
      flush()
      return nodes
    }

    function mdRenderList(items, ordered, context, listKey) {
      const tag = ordered ? 'ol' : 'ul'
      const firstNumber = ordered && items.length ? Number((items[0].marker.match(/^\d+/) || [1])[0]) : 1
      return h(tag, {
        key: listKey,
        className: 'lx-md-list',
        start: ordered && firstNumber && firstNumber !== 1 ? firstNumber : undefined
      }, items.map((item, index) => {
        let itemLines = item.lines
        let task = null
        const first = itemLines[0] || ''
        const taskMatch = first.match(/^\[([ xX])\]\s+(.*)$/)
        if (taskMatch) {
          task = taskMatch[1].toLowerCase() === 'x'
          itemLines = [taskMatch[2], ...itemLines.slice(1)]
        }
        const children = mdRenderBlocks(itemLines, context)
        return h('li', { key: `${listKey}-${index}`, className: task === null ? undefined : 'lx-md-task' },
          task !== null ? h('input', {
            type: 'checkbox', checked: task, disabled: true, readOnly: true,
            className: 'lx-md-checkbox', 'aria-label': task ? '已完成' : '未完成'
          }) : null,
          task !== null ? h('div', { className: 'lx-md-task-body' }, children) : children
        )
      }))
    }

    function mdRenderBlocks(lines, context) {
      const out = []
      let keyId = 0
      const nextKey = (name) => `md-${name}-${keyId++}`
      let i = 0
      while (i < lines.length) {
        const line = lines[i]
        if (!line.trim()) { i += 1; continue }

        const fence = mdFenceMatch(line)
        if (fence) {
          const marker = fence[1][0]
          const minLength = fence[1].length
          const info = String(fence[2] || '').trim().split(/\s+/)[0]
          const closer = new RegExp(`^ {0,3}${marker === '`' ? '`' : '~'}{${minLength},}\\s*$`)
          const codeLines = []
          i += 1
          while (i < lines.length) {
            if (closer.test(lines[i])) { i += 1; break }
            codeLines.push(lines[i])
            i += 1
          }
          out.push(h('pre', { key: nextKey('code'), className: 'lx-md-pre' },
            h('code', { className: info ? `language-${info}` : undefined }, codeLines.join('\n'))))
          continue
        }

        const heading = mdMatchHeading(line)
        if (heading) {
          out.push(h(`h${heading.level}`, { key: nextKey('h'), className: `lx-md-h lx-md-h${heading.level}` },
            mdRenderInline(heading.text, context)))
          i += 1
          continue
        }

        if (mdIsHr(line)) {
          out.push(h('hr', { key: nextKey('hr') }))
          i += 1
          continue
        }

        if (/^ {0,3}>/.test(line)) {
          const quoted = []
          while (i < lines.length) {
            const m = lines[i].match(/^ {0,3}>\s?(.*)$/)
            if (!m) break
            quoted.push(m[1])
            i += 1
          }
          if (quoted.some((entry) => entry.trim())) {
            out.push(h('blockquote', { key: nextKey('quote'), className: 'lx-md-quote' }, mdRenderBlocks(quoted, context)))
          }
          continue
        }

        const firstItem = mdMatchListItem(line)
        if (firstItem) {
          const baseIndent = firstItem.indent
          const ordered = firstItem.ordered
          const items = []
          while (i < lines.length) {
            const item = mdMatchListItem(lines[i])
            if (!item || item.indent !== baseIndent || item.ordered !== ordered) break
            const contentIndent = item.contentIndent
            const itemLines = [item.content]
            i += 1
            while (i < lines.length) {
              const cur = lines[i]
              if (!cur.trim()) {
                let next = i + 1
                while (next < lines.length && !lines[next].trim()) next += 1
                if (next < lines.length) {
                  const nextItem = mdMatchListItem(lines[next])
                  const nextIndent = lines[next].match(/^\s*/)[0].length
                  if (nextItem && nextItem.indent === baseIndent && nextItem.ordered === ordered) {
                    i = next
                    break
                  }
                  if (nextIndent > baseIndent) {
                    itemLines.push('')
                    i += 1
                    continue
                  }
                }
                break
              }
              const curItem = mdMatchListItem(cur)
              const curIndent = cur.match(/^\s*/)[0].length
              if (curItem && curItem.indent <= baseIndent) break
              if (!curItem && curIndent <= baseIndent) break
              itemLines.push(mdDedent(cur, contentIndent))
              i += 1
            }
            items.push({ lines: itemLines, marker: item.marker })
          }
          out.push(mdRenderList(items, ordered, context, nextKey('list')))
          continue
        }

        if (line.includes('|') && i + 1 < lines.length) {
          const align = mdTableAlign(lines[i + 1])
          if (align) {
            const headers = mdSplitTableRow(line)
            const rows = []
            i += 2
            while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
              rows.push(mdSplitTableRow(lines[i]))
              i += 1
            }
            const width = Math.max(headers.length, align.length, ...rows.map((row) => row.length))
            const cellStyle = (index) => (align[index] && align[index] !== 'left' ? { textAlign: align[index] } : undefined)
            out.push(h('div', { key: nextKey('table'), className: 'lx-md-table-wrap' },
              h('table', { className: 'lx-md-table' },
                h('thead', null, h('tr', null,
                  Array.from({ length: width }, (_, index) => h('th', { key: `th-${index}`, style: cellStyle(index) },
                    mdRenderInline(headers[index] ?? '', context)))
                )),
                rows.length
                  ? h('tbody', null, rows.map((row, rowIndex) => h('tr', { key: `tr-${rowIndex}` },
                      Array.from({ length: width }, (_, index) => h('td', { key: `td-${index}`, style: cellStyle(index) },
                        mdRenderInline(row[index] ?? '', context)))
                    )))
                  : null
              )
            ))
            continue
          }
        }

        if (i + 1 < lines.length && /^ {0,3}(=+|-+)\s*$/.test(lines[i + 1]) && !mdBlockStarts(lines, i)) {
          const level = lines[i + 1].trim().startsWith('=') ? 1 : 2
          out.push(h(`h${level}`, { key: nextKey('h'), className: `lx-md-h lx-md-h${level}` },
            mdRenderInline(line.trim(), context)))
          i += 2
          continue
        }

        const paragraph = []
        while (i < lines.length) {
          const cur = lines[i]
          if (!cur.trim()) break
          if (paragraph.length && mdBlockStarts(lines, i)) break
          paragraph.push(cur)
          i += 1
        }
        out.push(h('p', { key: nextKey('p'), className: 'lx-md-p' }, mdRenderInline(paragraph.join('\n'), context)))
      }
      return out
    }

    function renderMarkdown(source, options = {}) {
      return mdRenderBlocks(mdNormalize(source).split('\n'), {
        openRecording: typeof options.openRecording === 'function' ? options.openRecording : null
      })
    }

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
        this.offset = 0
        this.onError = null
        this.onSuccess = null
      }
      start(id, startOffset = 0) {
        this.id = id
        this.queue = []
        this.running = false
        this.failures = 0
        this.offset = Number.isFinite(startOffset) && startOffset >= 0 ? startOffset : 0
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
              const res = await fetch(`${API}/recording/audio?id=${encodeURIComponent(this.id)}&offset=${this.offset}`, {
                method: 'POST',
                headers: { 'content-type': 'application/octet-stream' },
                body: chunk
              })
              if (!res.ok) {
                let message = '音频保存失败'
                try { const data = await res.json(); message = data.error || message } catch {}
                throw new Error(message)
              }
              this.offset += chunk.length
              this.queue.shift()
              this.failures = 0
              this.onSuccess?.()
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

    // The microphone capture lives outside React so switching to another
    // workbench, window or conversation (which may unmount the panel) does not
    // stop an in-progress recording. A remounted panel reconnects to this
    // runtime and restores the recorder UI from the server session.
    const RECORDER_RUNTIME_KEY = '__lingxiNotesRecorderRuntime'
    function getRecorderRuntime() {
      const host = typeof window !== 'undefined' ? window : globalThis
      if (!host[RECORDER_RUNTIME_KEY]) {
        host[RECORDER_RUNTIME_KEY] = {
          stream: null, audioCtx: null, processor: null, source: null, gain: null,
          down: null, sender: null, pcmBuffer: new Uint8Array(0),
          paused: false, active: false, id: null, title: '', savedTitle: '',
          live: null, uploadError: '', unloadGuardInstalled: false,
          lastFrameAt: 0, micDevice: '', micRecovering: false, micMessage: '',
          micAttempts: 0, recovering: false, healthTimer: null, captureGeneration: 0
        }
      }
      return host[RECORDER_RUNTIME_KEY]
    }

    function teardownRecorderCapture(state) {
      if (!state) return
      stopMicHealthWatch(state)
      teardownCaptureNodes(state)
      try { state.sender?.stop?.() } catch {}
      state.active = false
      state.paused = false
      state.sender = null
      state.pcmBuffer = new Uint8Array(0)
      state.recovering = false
      state.micRecovering = false
      state.micMessage = ''
      state.micAttempts = 0
    }

    // Only a real page unload/close ends the background recording; switching
    // workbench, window or conversation merely hides or unmounts the panel.
    function installRecorderUnloadGuard(state) {
      if (!state || state.unloadGuardInstalled) return
      state.unloadGuardInstalled = true
      if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return
      window.addEventListener('beforeunload', () => {
        if (!state.active || !state.id) return
        const id = state.id
        state.active = false
        try { state.sender?.stop?.() } catch {}
        try {
          fetch(`${API}/recording/stop`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ id }),
            keepalive: true
          }).catch(() => {})
        } catch {}
      })
    }

    // ---- microphone health & recovery (P0) ------------------------------
    // A dropped Bluetooth/USB microphone or a stopped audio track must not end
    // the recording silently: the runtime watches audio frames and rebuilds the
    // capture graph on the same upload session, falling back to a simpler
    // constraint set (and eventually the system default input) when needed.
    const MAX_MIC_RECOVERY_ATTEMPTS = 5

    function micNowMs() {
      return typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now()
    }

    function micLabel(stream) {
      try {
        return String(stream?.getAudioTracks?.()[0]?.label || '').trim()
      } catch {
        return ''
      }
    }

    async function acquireMicrophoneStream(attempt = 1) {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        throw new Error('当前宿主未提供麦克风录音接口')
      }
      const variants = attempt >= 3
        ? [{ audio: { channelCount: 1 } }, { audio: true }]
        : [
            { audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } },
            { audio: { channelCount: 1 } },
            { audio: true }
          ]
      let lastError = null
      for (const constraints of variants) {
        try {
          return await navigator.mediaDevices.getUserMedia(constraints)
        } catch (error) {
          lastError = error
        }
      }
      throw lastError || new Error('无法打开麦克风')
    }

    function teardownCaptureNodes(state) {
      if (!state) return
      state.captureGeneration = (state.captureGeneration || 0) + 1
      try { state.processor?.disconnect() } catch {}
      try { state.source?.disconnect() } catch {}
      try { state.gain?.disconnect() } catch {}
      try { if (state.processor) state.processor.onaudioprocess = null } catch {}
      try { state.stream?.getTracks?.().forEach((track) => track.stop()) } catch {}
      const ctx = state.audioCtx
      if (ctx && typeof ctx.close === 'function') {
        try { void ctx.close() } catch {}
      }
      state.stream = null
      state.audioCtx = null
      state.processor = null
      state.source = null
      state.gain = null
      state.down = null
    }

    /** Build the browser capture graph and route 16 kHz PCM into the upload sender. */
    function wireRecorderCapture(state, stream, sender) {
      const AC = window.AudioContext || window.webkitAudioContext
      if (!AC) throw new Error('当前宿主未提供音频采集接口')
      const audioCtx = new AC()
      const source = audioCtx.createMediaStreamSource(stream)
      const processor = audioCtx.createScriptProcessor(4096, 1, 1)
      const gain = audioCtx.createGain()
      gain.gain.value = 0
      source.connect(processor)
      processor.connect(gain)
      gain.connect(audioCtx.destination)
      const generation = (state.captureGeneration || 0) + 1
      state.captureGeneration = generation
      state.down = new Downsampler(audioCtx.sampleRate / 16000)
      state.lastFrameAt = micNowMs()
      processor.onaudioprocess = (event) => {
        if (state.captureGeneration !== generation) return
        state.lastFrameAt = micNowMs()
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
      return { audioCtx, source, processor, gain }
    }

    function stopMicHealthWatch(state) {
      if (!state) return
      if (state.healthTimer) {
        clearInterval(state.healthTimer)
        state.healthTimer = null
      }
    }

    function startMicHealthWatch(state) {
      stopMicHealthWatch(state)
      if (!state || typeof setInterval !== 'function') return
      state.healthTimer = setInterval(() => {
        if (!state.active || !state.id || state.recovering) return
        const now = micNowMs()
        if (state.paused) {
          state.lastFrameAt = now
          let pausedTrack = null
          try { pausedTrack = state.stream?.getAudioTracks?.()[0] || null } catch {}
          if (!pausedTrack || pausedTrack.readyState === 'ended' || state.audioCtx?.state === 'closed') {
            void recoverMicrophone(state, 'track-ended')
          }
          return
        }
        let track = null
        try { track = state.stream?.getAudioTracks?.()[0] || null } catch {}
        const trackEnded = !track || track.readyState === 'ended'
        const ctxState = state.audioCtx?.state || ''
        const stalled = Boolean(state.lastFrameAt) && now - state.lastFrameAt > 4000
        if (trackEnded || ctxState === 'closed' || stalled) {
          void recoverMicrophone(state, trackEnded ? 'track-ended' : ctxState === 'closed' ? 'context-closed' : 'stalled')
        } else if (ctxState === 'suspended') {
          try { void state.audioCtx?.resume?.() } catch {}
        }
      }, 1000)
    }

    async function recoverMicrophone(state, reason = '') {
      if (!state || state.recovering || !state.active || !state.id) return
      state.recovering = true
      state.micRecovering = true
      state.micAttempts = 0
      try {
        while (state.active && state.id && state.micAttempts < MAX_MIC_RECOVERY_ATTEMPTS) {
          state.micAttempts += 1
          state.micMessage = `麦克风连接中断，正在尝试重新连接（第 ${state.micAttempts} 次）…`
          let stream = null
          try {
            stream = await acquireMicrophoneStream(state.micAttempts)
          } catch {
            stream = null
          }
          if (!state.active || !state.id) {
            try { stream?.getTracks?.().forEach((track) => track.stop()) } catch {}
            break
          }
          if (stream) {
            try {
              teardownCaptureNodes(state)
              const nodes = wireRecorderCapture(state, stream, state.sender)
              state.stream = stream
              state.audioCtx = nodes.audioCtx
              state.source = nodes.source
              state.processor = nodes.processor
              state.gain = nodes.gain
              state.micDevice = micLabel(stream)
              state.lastFrameAt = micNowMs()
              state.micRecovering = false
              state.micMessage = state.micAttempts > 1
                ? `麦克风已重新连接（${state.micDevice || '默认设备'}），中断期间可能缺少声音。`
                : '麦克风已重新连接。'
              state.micAttempts = 0
              return
            } catch (error) {
              try { stream.getTracks().forEach((track) => track.stop()) } catch {}
              state.micMessage = `麦克风已找到，但音频采集启动失败：${error?.message || error}`
            }
          }
          await sleep(1200 + state.micAttempts * 800)
        }
        if (state.active && state.id) {
          state.micRecovering = false
          state.micMessage = '麦克风未能重新连接，请检查输入设备和麦克风权限；录音仍在继续保存。'
        }
      } finally {
        state.recovering = false
        if (!state.active || !state.id) state.micRecovering = false
      }
    }

    function recStatusLabel(record, phase) {
      const engine = record && record.engine === 'local' ? 'local' : 'remote'
      if (phase === 'recording' && record) {
        const s = record.status
        if (s === 'live') return engine === 'local' ? '本地离线转写中' : '正在实时转写'
        if (s === 'connecting') return '正在连接语音识别，先在本机录音…'
        if (s === 'reconnecting') return '识别暂时连不上，本机继续录音'
        if (s === 'recording-local') return engine === 'local' ? '本机录音中（本地转写未就绪）' : '未配置语音识别，先在本机录音'
        if (s === 'finalizing') return '正在整理转写…'
        return '正在录音…'
      }
      const s = (record && record.status) || ''
      if (s === 'live') return engine === 'local' ? '本地离线转写中' : '实时转写中'
      if (s === 'connecting') return '正在连接识别…'
      if (s === 'reconnecting' || s === 'transcribe-waiting') return '识别连不上，重试中…'
      if (s === 'recording-local') return engine === 'local' ? '本机录音中（未转写）' : '本机录音中'
      if (s === 'finalizing') return '正在整理转写…'
      if (s === 'transcribing') return engine === 'local' ? '正在本地补转写…' : '正在补转写…'
      if (s === 'transcribe-paused') return '补转写等待中'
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

    /**
     * Decide how the open editor should react to a note snapshot from the
     * server. AI tools can append to the current note while the user is not
     * editing or even while they have unsaved typing.
     */
    function reconcileEditorWithServer({ current, base, note, dirty }) {
      const editor = current || EMPTY_EDITOR
      const next = { title: note.title || '', content: note.content || '', categoryId: note.categoryId || '' }
      const synced = base && base.id === note.id ? base : null
      if (synced && synced.title === next.title && synced.content === next.content && synced.categoryId === next.categoryId) {
        return { action: 'none', server: synced }
      }
      if (editor.title === next.title && editor.content === next.content && editor.categoryId === next.categoryId) {
        return { action: 'none', server: { id: note.id, ...next } }
      }
      if (!dirty) {
        return { action: 'apply', server: { id: note.id, ...next }, toast: '当前笔记已在 AI 助手中更新，已刷新显示。' }
      }
      // Unsaved edits exist. Only auto-merge an append-only server change so
      // local typing is never overwritten.
      const sameSelection = Boolean(synced && editor.title === synced.title && editor.categoryId === synced.categoryId)
      const appendOnly = sameSelection && next.title === synced.title && next.categoryId === synced.categoryId
        && next.content.startsWith(synced.content) && editor.content.startsWith(synced.content)
      if (appendOnly) {
        const suffix = next.content.slice(synced.content.length)
        if (suffix) {
          return {
            action: 'merge',
            content: `${editor.content}${suffix}`,
            server: { id: note.id, ...next },
            toast: 'AI 已向当前笔记追加内容，已合并到你的编辑区，请检查后保存。'
          }
        }
      }
      return {
        action: 'conflict',
        server: { id: note.id, ...next },
        toast: '当前笔记已被其他操作更新；为保留你的未保存编辑，暂未覆盖，请先保存或复制后再刷新。'
      }
    }

    function Panel({ service, entry, conversation, pluginCtx, active }) {
      const [bundle, setBundle] = useState(null)
      const [loadError, setLoadError] = useState('')
      const [selectedId, setSelectedId] = useState(() => {
        try { return localStorage.getItem('lingxi:selected-note') || '' } catch { return '' }
      })
      const [categoryFilter, setCategoryFilter] = useState('all')
      const [sortBy, setSortBy] = useState('created-desc')
      const [search, setSearch] = useState('')
      const [editor, setEditor] = useState(EMPTY_EDITOR)
      const [dirty, setDirty] = useState(false)
      const [saving, setSaving] = useState(false)
      const [modal, setModal] = useState(null)
      const [settingsForm, setSettingsForm] = useState(null)
      const [settingsBusy, setSettingsBusy] = useState(false)
      const [localSpeech, setLocalSpeech] = useState(null)
      const [localBusy, setLocalBusy] = useState(false)
      const [newCategoryName, setNewCategoryName] = useState('')
      const [aiOpen, setAiOpen] = useState(false)
      const [previewMode, setPreviewMode] = useState(false)
      const [sideCollapsed, setSideCollapsed] = useState(() => {
        try { return localStorage.getItem('lingxi:side-collapsed') === '1' } catch { return false }
      })
      const [menuOpen, setMenuOpen] = useState(false)
      const [libraryOpen, setLibraryOpen] = useState(false)
      const [libraryQuery, setLibraryQuery] = useState('')
      const [modelOptions, setModelOptions] = useState([])
      const [modelStatus, setModelStatus] = useState('idle')
      const [modelError, setModelError] = useState('')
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
      const [aiBox, setAiBox] = useState(() => {
        const base = { x: null, y: null, w: null, h: null, docked: false, minimized: false }
        try {
          const raw = JSON.parse(localStorage.getItem('lingxi:ai-box') || 'null')
          if (raw && typeof raw === 'object') {
            return {
              ...base,
              x: Number.isFinite(raw.x) ? raw.x : null,
              y: Number.isFinite(raw.y) ? raw.y : null,
              w: Number.isFinite(raw.w) ? raw.w : null,
              h: Number.isFinite(raw.h) ? raw.h : null,
              docked: raw.docked === true
            }
          }
        } catch {}
        return base
      })
      const [toolbarHeight, setToolbarHeight] = useState(0)

      const rootRef = useRef(null)
      const recElRef = useRef(null)
      const aiElRef = useRef(null)
      const toolbarRef = useRef(null)
      const transcriptRef = useRef(null)
      const lastMinutesKeyRef = useRef('')
      const pendingAutoMinutesRef = useRef(null)
      const autoRetryRef = useRef({ id: '', tries: 0 })
      const appliedModelRef = useRef({})
      const aiModelRef = useRef(null)
      const editorRef = useRef(EMPTY_EDITOR)
      const dirtyRef = useRef(false)
      const editRevRef = useRef(0)
      const selectedIdRef = useRef('')
      // Last server snapshot that the editor was synced with, used to detect
      // changes written by AI tools while this note is open.
      const serverSyncRef = useRef({ id: '', title: '', content: '', categoryId: '' })
      const recorderRef = useRef(getRecorderRuntime())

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

      const startAiResize = useCallback((event, axis) => {
        if (event.button !== undefined && event.button !== 0) return
        event.preventDefault()
        event.stopPropagation()
        const root = rootRef.current
        const el = aiElRef.current
        if (!root || !el) return
        const rootRect = root.getBoundingClientRect()
        const elRect = el.getBoundingClientRect()
        const startX = event.clientX
        const startY = event.clientY
        const startW = elRect.width
        const startH = elRect.height
        const startLeft = elRect.left - rootRect.left
        const startTop = elRect.top - rootRect.top
        const move = (ev) => {
          const dx = ev.clientX - startX
          const dy = ev.clientY - startY
          setAiBox((prev) => {
            const next = { ...prev }
            if (prev.docked) {
              // Docked sidebar sits on the right edge, so its width handle is on
              // the left side: dragging left widens the panel.
              const maxW = Math.max(260, rootRect.width - 260)
              const delta = axis === 'right' ? dx : -dx
              next.w = Math.round(Math.min(Math.max(260, startW + delta), maxW))
              return next
            }
            if (axis === 'right') return next
            if (axis !== 'top') {
              next.w = Math.round(Math.min(Math.max(280, startW - dx), Math.max(280, rootRect.width - 24)))
              if (prev.x != null) next.x = Math.max(0, Math.round(startLeft + (startW - next.w)))
            }
            if (axis !== 'left') {
              next.h = Math.round(Math.min(Math.max(220, startH - dy), Math.max(220, rootRect.height - 24)))
              if (prev.y != null) next.y = Math.max(0, Math.round(startTop + (startH - next.h)))
            }
            return next
          })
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

      function toggleAiDock() {
        setAiBox((prev) => {
          if (prev.docked) return { ...prev, docked: false, x: null, y: null }
          return {
            ...prev,
            docked: true,
            x: null,
            y: null,
            minimized: false,
            w: prev.w != null ? Math.min(Math.max(260, prev.w), 560) : 360
          }
        })
      }

      // Keep a dragged or resized floating window inside the workbench after layout changes.
      useEffect(() => {
        const root = rootRef.current
        if (!root) return
        const clamp = () => {
          const rootRect = root.getBoundingClientRect()
          if (!rootRect.width || !rootRect.height) return
          for (const [elRef, setBox] of [[recElRef, setRecBox], [aiElRef, setAiBox]]) {
            const el = elRef.current
            if (!el) continue
            const width = el.offsetWidth
            const height = el.offsetHeight
            setBox((prev) => {
              const next = { ...prev }
              let changed = false
              if (prev.x != null && prev.y != null) {
                const x = Math.min(Math.max(0, rootRect.width - width), Math.max(0, prev.x))
                const y = Math.min(Math.max(0, rootRect.height - height), Math.max(0, prev.y))
                if (x !== prev.x) { next.x = x; changed = true }
                if (y !== prev.y) { next.y = y; changed = true }
              }
              if (prev.w != null) {
                const maxW = prev.docked
                  ? Math.max(260, rootRect.width - 260)
                  : Math.max(280, rootRect.width - 24)
                const w = Math.round(Math.min(Math.max(260, prev.w), maxW))
                if (w !== prev.w) { next.w = w; changed = true }
              }
              if (prev.h != null && !prev.docked) {
                const h = Math.round(Math.min(Math.max(220, prev.h), Math.max(220, rootRect.height - 24)))
                if (h !== prev.h) { next.h = h; changed = true }
              }
              return changed ? next : prev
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
      }, [recOpen, aiOpen, recBox.minimized, aiBox.minimized, aiBox.docked])

      const boxStyle = (box) => {
        const style = {}
        if (box.x != null && box.y != null) {
          style.left = box.x
          style.top = box.y
          style.right = 'auto'
          style.bottom = 'auto'
        }
        if (box.w != null) style.width = box.w
        if (box.h != null) style.height = box.h
        return style
      }

      useEffect(() => {
        const el = toolbarRef.current
        if (!el) return
        const update = () => setToolbarHeight(Math.round(el.getBoundingClientRect().height))
        update()
        let observer
        if (typeof ResizeObserver !== 'undefined') {
          observer = new ResizeObserver(update)
          observer.observe(el)
        }
        window.addEventListener('resize', update)
        return () => {
          observer?.disconnect()
          window.removeEventListener('resize', update)
        }
      }, [])
      useEffect(() => {
        try {
          localStorage.setItem('lingxi:ai-box', JSON.stringify({
            x: aiBox.x, y: aiBox.y, w: aiBox.w, h: aiBox.h, docked: aiBox.docked
          }))
        } catch {}
      }, [aiBox.x, aiBox.y, aiBox.w, aiBox.h, aiBox.docked])

      useEffect(() => { selectedIdRef.current = selectedId }, [selectedId])
      useEffect(() => {
        try {
          if (selectedId) localStorage.setItem('lingxi:selected-note', selectedId)
          else localStorage.removeItem('lingxi:selected-note')
        } catch {}
      }, [selectedId])
      useEffect(() => { aiModelRef.current = bundle?.settings?.ai?.model || null }, [bundle])
      useEffect(() => {
        try { localStorage.setItem('lingxi:side-collapsed', sideCollapsed ? '1' : '0') } catch {}
      }, [sideCollapsed])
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

      // Keep notes and recordings fresh while the workbench is visible. AI
      // tools run in the BISHENG conversation (outside this React tree), so
      // their writes must be picked up here without requiring a manual refresh.
      useEffect(() => {
        if (active === false) return
        const refresh = () => { refreshBundle().catch(() => {}) }
        refresh()
        const timer = setInterval(() => {
          if (typeof document !== 'undefined' && document.hidden) return
          refresh()
        }, 2000)
        const onVisible = () => { if (typeof document === 'undefined' || !document.hidden) refresh() }
        if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisible)
        return () => {
          clearInterval(timer)
          if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisible)
        }
      }, [active, refreshBundle])

      useEffect(() => {
        const onFocus = () => { refreshBundle().catch(() => {}) }
        window.addEventListener('focus', onFocus)
        return () => window.removeEventListener('focus', onFocus)
      }, [refreshBundle])

      // Automatically ask AI for meeting minutes, but only after recognition is
      // fully finished (status "done"). While the ASR network is down the
      // recording ends as "recorded" and we wait instead of summarizing.
      useEffect(() => {
        if (!rec || rec.phase !== 'stopped') return
        const pending = pendingAutoMinutesRef.current
        if (!pending || pending.id !== rec.id) return
        if (rec.live?.status !== 'done') return
        const transcript = String(rec.live?.transcript || '').trim()
        if (!transcript) return
        pendingAutoMinutesRef.current = null
        void askAiForRecording({ id: rec.id, title: pending.title || rec.title }, { background: true })
      }, [rec?.phase, rec?.id, rec?.live?.status, rec?.live?.transcript])

      // When a recording ended while the ASR network was down, keep retrying
      // transcription while the recorder window shows it; once it completes the
      // pending minutes request above fires automatically.
      useEffect(() => {
        if (!rec?.id || rec.phase !== 'stopped') return
        const live = rec.live || {}
        if (live.status !== 'recorded' || !live.needsTranscribe) return
        const pending = pendingAutoMinutesRef.current
        if (!recOpen && !(pending && pending.id === rec.id)) return
        if (autoRetryRef.current.id !== rec.id) autoRetryRef.current = { id: rec.id, tries: 0 }
        let cancelled = false
        const attempt = async () => {
          if (autoRetryRef.current.tries >= 30) return
          autoRetryRef.current.tries++
          try {
            const res = await request('/recording/transcribe', { method: 'POST', body: JSON.stringify({ id: rec.id }) })
            if (cancelled) return
            if (res.recording.status === 'recorded') return
            pendingAutoMinutesRef.current = { id: rec.id, title: rec.title }
            setRec((prev) => prev && prev.id === rec.id
              ? { ...prev, phase: res.recording.status === 'done' ? 'stopped' : 'transcribing', live: res.recording }
              : prev)
            setToast('网络已恢复，正在自动补转写；识别完成后会自动生成会议纪要。')
          } catch {}
        }
        const timer = setInterval(() => { void attempt() }, 20000)
        return () => { cancelled = true; clearInterval(timer) }
      }, [recOpen, rec?.id, rec?.phase, rec?.live?.status, rec?.live?.needsTranscribe])

      useEffect(() => {
        const onKey = (event) => {
          if (event.key !== 'Escape') return
          setMenuOpen(false)
          setLibraryOpen(false)
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [])

      useEffect(() => {
        if (!menuOpen) return
        const onDown = (event) => {
          const target = event.target
          if (target && typeof target.closest === 'function' && target.closest('.lx-menu-wrap')) return
          setMenuOpen(false)
        }
        document.addEventListener('pointerdown', onDown)
        return () => document.removeEventListener('pointerdown', onDown)
      }, [menuOpen])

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

      // When the workbench reopens with a remembered note and no recording was
      // chosen yet, restore the same default recording context as a fresh selection.
      useEffect(() => {
        if (!bundle || !selectedId || contextRecId) return
        const latest = latestRecordingFor(selectedId, bundle.recordings)
        if (latest) setContextRecId(latest)
      }, [bundle, selectedId, contextRecId])

      // Pick up changes made outside this editor, for example AI tools
      // appending minutes to the currently open note.
      useEffect(() => {
        if (!bundle || !selectedId) return
        const note = bundle.notes.find((n) => n.id === selectedId)
        if (!note) return
        const current = editorRef.current || EMPTY_EDITOR
        const base = serverSyncRef.current
        if (!base.id && !dirtyRef.current) {
          // Initial load with a remembered selection: show the note silently.
          applyEditor(note)
          return
        }
        const result = reconcileEditorWithServer({ current, base, note, dirty: dirtyRef.current })
        if (result.action === 'none') {
          serverSyncRef.current = result.server
          return
        }
        if (result.action === 'apply') {
          applyEditor(note)
          if (result.toast) setToast(result.toast)
          return
        }
        if (result.action === 'merge') {
          editRevRef.current++
          const merged = { ...current, content: result.content }
          editorRef.current = merged
          setEditor(merged)
          dirtyRef.current = true
          setDirty(true)
          serverSyncRef.current = result.server
          if (result.toast) setToast(result.toast)
          return
        }
        serverSyncRef.current = result.server
        if (result.toast) setToast(result.toast)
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
        serverSyncRef.current = note
          ? { id: note.id, title: next.title, content: next.content, categoryId: next.categoryId }
          : { id: '', title: '', content: '', categoryId: '' }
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
          if (selectedIdRef.current === res.note.id) {
            serverSyncRef.current = {
              id: res.note.id,
              title: res.note.title || '',
              content: res.note.content || '',
              categoryId: res.note.categoryId || ''
            }
          }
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

      async function refreshLocalSpeech(showError = false) {
        try {
          const res = await request('/local-speech/status')
          setLocalSpeech(res.local || null)
          return res.local || null
        } catch (error) {
          if (showError) {
            setLocalSpeech({
              available: false,
              ready: false,
              phase: 'unavailable',
              reason: `无法读取本地离线转写状态：${error?.message || error}`,
              providers: []
            })
          }
          return null
        }
      }

      async function prepareLocalSpeech() {
        if (localBusy) return
        setLocalBusy(true)
        try {
          const res = await request('/local-speech/prepare', { method: 'POST', body: JSON.stringify({}) })
          setLocalSpeech(res.local || null)
          if (res.ok === false) setToast(`准备本地模型失败：${res.error || '未知错误'}`)
          else if (res.local?.restartRequired) setToast('已启用“语音输入”插件，请重启 BISHENG 后再准备本地模型。')
          else setToast('已开始准备本地语音模型，请稍候…')
          void refreshLocalSpeech()
        } catch (error) {
          setToast(`准备本地模型失败：${error?.message || error}`)
        } finally {
          setLocalBusy(false)
        }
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
          protocol: s.protocol || '2pass',
          engine: s.engine || 'auto',
          services,
          language: s.language || 'zh',
          spkThreshold: s.spkThreshold ?? 0.55,
          maxSpeakers: s.maxSpeakers ?? 8,
          punc: s.punc !== false,
          vad: s.vad !== false,
          hotwords: s.hotwords || '',
          aiModel: s.ai?.model ? `${s.ai.model.provider}::${s.ai.model.model}` : ''
        })
        setModal('settings')
        void loadModelCatalog(true)
        void refreshLocalSpeech(true)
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
            engine: settingsForm.engine || 'auto',
            services,
            language: settingsForm.language,
            spkThreshold: Number(settingsForm.spkThreshold),
            maxSpeakers: Number(settingsForm.maxSpeakers),
            punc: Boolean(settingsForm.punc),
            vad: settingsForm.vad !== false,
            hotwords: settingsForm.hotwords
          }
          const res = await request('/settings', { method: 'POST', body: JSON.stringify({ asr }) })
          let latest = res.settings
          const currentKey = settings?.ai?.model ? `${settings.ai.model.provider}::${settings.ai.model.model}` : ''
          const nextKey = settingsForm.aiModel || ''
          if (nextKey !== currentKey) {
            const [provider, model] = nextKey ? nextKey.split('::') : ['', '']
            const aiRes = await request('/settings/ai', {
              method: 'POST',
              body: JSON.stringify({ model: provider && model ? { provider, model } : null })
            })
            latest = aiRes.settings
          }
          setBundle((prev) => prev ? { ...prev, settings: latest } : prev)
          aiModelRef.current = latest?.ai?.model || null
          appliedModelRef.current = {}
          const activeSession = (() => { try { return service?.currentSession?.() || '' } catch { return '' } })()
          const chosen = latest?.ai?.model
          let applied = false
          if (chosen && activeSession && isOwnedSession(activeSession)) {
            applied = await applyModelToSession(activeSession)
          }
          setModal(null)
          if (chosen && activeSession && isOwnedSession(activeSession) && !applied) {
            setToast('设置已保存，但当前对话的模型切换失败；请查看 AI 助手提示或稍后重试。')
          } else if (chosen) {
            setToast(`设置已保存，AI 对话模型：${chosen.provider} · ${chosen.model}`)
          } else {
            setToast('设置已保存（仅保存在本机）。')
          }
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
      function remoteService() {
        try {
          return pluginCtx.remote || pluginCtx.get?.('remote') || null
        } catch {
          return null
        }
      }

      async function loadModelCatalog(force) {
        if (!force && modelStatus === 'loading') return
        setModelStatus('loading')
        setModelError('')
        try {
          const options = []
          let errors = []
          try {
            // Preferred: the workbench's own server route, which lists models the
            // same way the bidding workbench does (host LLM registry).
            const data = await request('/models')
            for (const group of data?.providers || []) {
              for (const model of group.models || []) {
                options.push({
                  key: `${group.provider}::${model.id}`,
                  provider: group.provider,
                  model: model.id,
                  label: `${group.name || group.provider} · ${model.name || model.id}`
                })
              }
            }
            errors = Array.isArray(data?.errors) ? data.errors : []
          } catch (serverError) {
            const remote = remoteService()
            if (!remote?.models?.catalog) throw serverError
            const res = await remote.models.catalog()
            if (!res?.ok) throw new Error(`${res?.error?.code || 'error'}：${res?.error?.message || '读取模型列表失败'}`)
            for (const group of res.value?.groups || []) {
              for (const model of group.models || []) {
                options.push({
                  key: `${group.id}::${model.id}`,
                  provider: group.id,
                  model: model.id,
                  label: `${group.name || group.id} · ${model.name || model.id}`
                })
              }
            }
          }
          setModelOptions(options)
          if (!options.length) {
            setModelStatus('error')
            setModelError(errors[0] || 'BISHENG 当前没有可选的模型。')
          } else {
            setModelStatus('ready')
            if (errors.length) setModelError(errors.join('；'))
          }
        } catch (error) {
          setModelStatus('error')
          setModelError(error?.message || '读取模型列表失败。')
        }
      }

      async function applyModelToSession(sessionId) {
        const selection = aiModelRef.current
        if (!sessionId || !selection?.provider || !selection?.model) return false
        const key = `${selection.provider}/${selection.model}/${selection.reasoningEffort || ''}`
        if (appliedModelRef.current[sessionId] === key) return true
        const payload = {
          sessionId,
          provider: selection.provider,
          model: selection.model,
          ...(selection.reasoningEffort ? { reasoningEffort: selection.reasoningEffort } : {})
        }
        try {
          // Preferred: switch the session model through the workbench server.
          const res = await request('/models/apply', { method: 'POST', body: JSON.stringify(payload) })
          if (res?.ok) {
            appliedModelRef.current[sessionId] = key
            return true
          }
          throw new Error(res?.error || '切换模型失败。')
        } catch (serverError) {
          const remote = remoteService()
          if (!remote?.session?.selectModel) {
            setAiHint(`模型切换失败：${serverError?.message || serverError}`)
            return false
          }
          try {
            const res = await remote.session.selectModel(payload)
            if (res?.ok) {
              appliedModelRef.current[sessionId] = key
              return true
            }
            setAiHint(`模型切换失败：${res?.error?.message || res?.error?.code || serverError?.message || '未知错误'}`)
            return false
          } catch (error) {
            setAiHint(`模型切换失败：${error?.message || serverError?.message || error}`)
            return false
          }
        }
      }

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
          void applyModelToSession(id)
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
          else void applyModelToSession(id)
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
          await applyModelToSession(sessionId)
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

      async function askAiForRecording(record, options = {}) {
        const background = Boolean(options.background)
        const recognition = record?.live?.status || record?.status || ''
        if (recognition && recognition !== 'done') {
          setToast('识别尚未完成：等网络恢复并完成全部识别后才会生成会议纪要。')
          return
        }
        setContextRecId(record.id)
        try { await request('/context', { method: 'POST', body: JSON.stringify({ noteId: selectedId || '', recordingId: record.id }) }) } catch {}
        setMinutesStatus('requested')
        if (rec?.id === record.id) setRecTab('minutes')
        if (background) {
          setToast('录音已保存，正在后台生成会议纪要…')
        } else {
          setAiOpen(true)
          setAiBox((prev) => ({ ...prev, minimized: false }))
        }
        const id = await ensureConversation()
        if (!id) { setMinutesStatus('failed'); return }
        const prompt = `请先使用 lingxi_read_recording（id="${record.id}"）读取这段录音的转写内容，然后生成一份会议纪要，包含：会议主题、时间、参会/说话人、主要议题、讨论要点、决议、待办事项（负责人和截止时间）。如果转写内容不完整，请先说明。生成后立即调用 lingxi_update_recording_minutes（recordingId="${record.id}"，minutes=完整纪要正文）把纪要保存到录音的“会议纪要”标签页，不要直接写入笔记；然后简短告诉我纪要已生成，可在录音窗口的“会议纪要”页单独插入笔记。如果我明确要求插入当前笔记或保存为新笔记，再调用 lingxi_save_recording_minutes：插入当前笔记前必须先调用 lingxi_get_current_context 读取此刻打开的笔记，并把 currentNote.id 作为 noteId 传入（不要沿用之前对话里的旧 noteId）；如果当前没有打开的笔记，就不传 noteId，让它新建一篇；保存为新笔记时传 newNote=true。如果我要求单独把录音链接和文字内容插入当前笔记，调用 lingxi_insert_recording_to_note（recordingId="${record.id}"，不传 noteId 即插入此刻打开的笔记）。`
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

      async function commitRecordingTitle() {
        if (!rec?.id) return
        const title = String(rec.title || '').trim()
        if (!title) {
          setToast('录音标题不能为空。')
          return
        }
        if (rec.savedTitle === title) return
        try {
          await request('/recording/rename', { method: 'POST', body: JSON.stringify({ id: rec.id, title }) })
          setRec((prev) => prev && prev.id === rec.id ? { ...prev, title, savedTitle: title } : prev)
          refreshBundle().catch(() => {})
        } catch (error) {
          setToast(`重命名失败：${error?.message || error}`)
        }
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
        const phase = ['transcribing', 'transcribe-waiting', 'transcribe-paused'].includes(status) ? 'transcribing' : 'stopped'
        setContextRecId(latest.id)
        setMinutesStatus(latest.minutes ? 'ready' : 'idle')
        lastMinutesKeyRef.current = `${latest.id}::${latest.minutes || ''}`
        setRecTab(!latest.transcript && latest.minutes ? 'minutes' : 'transcript')
        setRec({
          id: latest.id,
          title: latest.title || '录音',
          savedTitle: latest.title || '录音',
          phase,
          paused: false,
          live: {
            id: latest.id,
            status,
            engine: latest.engine === 'local' ? 'local' : 'remote',
            fallbackReason: latest.fallbackReason || '',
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
          return await acquireMicrophoneStream(1)
        } catch (error) {
          setRecError(`无法打开麦克风：${error?.message || error}`)
          return null
        }
      }

      function attachCapture(stream, id, title, initialLive) {
        const sender = new AudioSender()
        sender.start(id, initialLive?.bytesWritten ?? 0)
        const state = recorderRef.current
        const nodes = wireRecorderCapture(state, stream, sender)
        Object.assign(state, {
          stream, audioCtx: nodes.audioCtx, source: nodes.source, processor: nodes.processor, gain: nodes.gain,
          sender, pcmBuffer: new Uint8Array(0), paused: false, active: true, id,
          title, savedTitle: title, live: initialLive, uploadError: '',
          micDevice: micLabel(stream), micRecovering: false, micMessage: '', micAttempts: 0,
          recovering: false, lastFrameAt: micNowMs()
        })
        installRecorderUnloadGuard(state)
        sender.onError = () => {
          state.uploadError = '音频保存暂时失败，正在重试…'
          setRec((prev) => prev && prev.id === id ? { ...prev, uploadError: state.uploadError } : prev)
        }
        sender.onSuccess = () => {
          if (!state.uploadError) return
          state.uploadError = ''
          setRec((prev) => prev && prev.id === id ? { ...prev, uploadError: '' } : prev)
        }
        startMicHealthWatch(state)
        setRec({
          id, title, savedTitle: title, phase: 'recording', paused: false, uploadError: '', live: initialLive,
          micDevice: state.micDevice, micRecovering: false, micMessage: ''
        })
      }

      function stopStream(stream) {
        try { stream?.getTracks?.().forEach((track) => track.stop()) } catch {}
      }

      async function startRecording() {
        if (rec && (rec.phase === 'recording' || rec.phase === 'stopping')) return
        if (recorderRef.current.active) {
          setToast('当前正在录音，请先停止录音后再开始新的录音。')
          return
        }
        setRecError('')
        const stream = await openMicrophone()
        if (!stream) return
        const previousTranscribing = Boolean(rec && rec.phase === 'transcribing')
        let createdId = ''
        try {
          const title = recTitle.trim() || `录音 ${fmtDateTime(new Date().toISOString())}`
          const res = await request('/recording/start', { method: 'POST', body: JSON.stringify({ title, noteId: selectedId || '' }) })
          createdId = res.recording.id
          setContextRecId(createdId)
          pendingAutoMinutesRef.current = null
          attachCapture(stream, createdId, title, res.recording)
          setRecTab('transcript')
          setMinutesStatus('idle')
          lastMinutesKeyRef.current = ''
          setRecTitle('')
          if (previousTranscribing) setToast('已开始新录音，之前的补转写已让位，录音结束后会自动从断点继续。')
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
        if (rec && (rec.phase === 'recording' || rec.phase === 'stopping')) {
          setToast('当前正在录音，请先停止录音后再继续其他录音。')
          return
        }
        if (recorderRef.current.active) {
          setToast('当前正在录音，请先停止录音后再继续其他录音。')
          return
        }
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
          stopMicHealthWatch(state)
          state.captureGeneration = (state.captureGeneration || 0) + 1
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
          state.source = null
          state.gain = null
          state.down = null
          state.sender = null
          state.pcmBuffer = new Uint8Array(0)
          state.paused = false
          state.id = null
          state.title = ''
          state.savedTitle = ''
          state.live = null
          state.uploadError = ''
          state.micDevice = ''
          state.micRecovering = false
          state.micMessage = ''
          state.micAttempts = 0
          state.recovering = false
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
            const runtime = recorderRef.current
            const attached = runtime.active && runtime.id === rec.id
            if (attached) runtime.live = live
            setRec((prev) => {
              if (!prev || prev.id !== rec.id) return prev
              const phase = terminal && (prev.phase === 'stopping' || prev.phase === 'transcribing') ? 'stopped' : prev.phase
              const uploadError = attached ? runtime.uploadError : prev.uploadError
              return {
                ...prev,
                live,
                phase,
                uploadError,
                micRecovering: attached ? runtime.micRecovering === true : false,
                micMessage: attached ? (runtime.micMessage || '') : '',
                micDevice: attached ? (runtime.micDevice || '') : ''
              }
            })
            if (terminal) void refreshBundle().catch(() => {})
          } catch {}
          if (!cancelled) timer = setTimeout(poll, 650)
        }
        void poll()
        return () => { cancelled = true; if (timer) clearTimeout(timer) }
      }, [rec?.id, rec?.phase, refreshBundle])

      // Switching workbench/window/conversation can unmount this panel, but the
      // microphone capture keeps running in the module-level runtime. When the
      // panel mounts again, reattach the recorder UI to that live session.
      useEffect(() => {
        const runtime = recorderRef.current
        if (!runtime || !runtime.active || !runtime.id) return
        let cancelled = false
        const id = runtime.id
        const restore = async () => {
          let live = runtime.live || {
            id, status: 'live', transcript: '', partial: '', durationMs: 0,
            needsTranscribe: false, error: '', hasAudio: true
          }
          try {
            const res = await request(`/recording/state?id=${encodeURIComponent(id)}`)
            if (cancelled) return
            live = res.recording || live
          } catch {}
          if (cancelled) return
          const terminal = live.status === 'done' || live.status === 'recorded'
          const title = runtime.title || live.title || '录音'
          const savedTitle = runtime.savedTitle || title
          const paused = Boolean(runtime.paused)
          if (terminal) teardownRecorderCapture(runtime)
          setContextRecId(id)
          setRec({
            id,
            title,
            savedTitle,
            phase: terminal ? 'stopped' : 'recording',
            paused: terminal ? false : paused,
            uploadError: terminal ? '' : (runtime.uploadError || ''),
            micRecovering: terminal ? false : Boolean(runtime.micRecovering),
            micMessage: terminal ? '' : (runtime.micMessage || ''),
            micDevice: terminal ? '' : (runtime.micDevice || ''),
            live
          })
          setRecOpen(true)
          setRecBox((prev) => ({ ...prev, minimized: false }))
          if (terminal && live.status === 'done') pendingAutoMinutesRef.current = { id, title }
        }
        void restore()
        return () => { cancelled = true }
      }, [])

      // Keep the local speech model status fresh while settings or the
      // recorder panel is open, so readiness and preparation progress are visible.
      useEffect(() => {
        if (modal !== 'settings' && !recOpen) return
        let cancelled = false
        const load = async () => {
          try {
            const res = await request('/local-speech/status')
            if (!cancelled) setLocalSpeech(res.local || null)
          } catch {}
        }
        void load()
        const timer = setInterval(() => {
          if (typeof document !== 'undefined' && document.hidden) return
          void load()
        }, 2500)
        return () => { cancelled = true; clearInterval(timer) }
      }, [modal, recOpen])

     async function retranscribe(record) {
       try {
         const res = await request('/recording/transcribe', { method: 'POST', body: JSON.stringify({ id: record.id }) })
         const live = res.recording || {}
         if (rec && (rec.phase === 'recording' || rec.phase === 'stopping')) {
           setToast('当前录音优先，补转写已排队，录音结束后会从断点自动继续。')
           return
         }
         if (live.status === 'transcribe-paused') {
           setToast('当前有录音在进行，补转写已排队，录音结束后会从断点自动继续。')
           return
         }
         setContextRecId(record.id)
          pendingAutoMinutesRef.current = { id: record.id, title: record.title || '录音' }
        setRec({
           id: record.id,
           title: record.title || live.title || '录音',
           savedTitle: record.title || live.title || '录音',
           phase: live.status === 'done' ? 'stopped' : 'transcribing',
            paused: false,
            live: {
              ...live,
              id: record.id,
              status: live.status || 'transcribing',
              transcript: live.transcript ?? (record.transcript || ''),
              partial: live.partial || '',
              durationMs: live.durationMs || record.durationMs || 0,
              needsTranscribe: live.needsTranscribe ?? true,
              error: live.error || '',
              hasAudio: live.hasAudio || true
            }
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

      function renderNotePreview(content) {
        const source = String(content || '')
        if (!source.trim()) return h('div', { className: 'lx-preview lx-md' }, h('div', { className: 'lx-hint' }, '还没有内容'))
        return h('div', { className: 'lx-preview lx-md' }, renderMarkdown(source, {
          openRecording: (recId) => {
            const target = recordings.find((r) => r.id === recId)
            if (target) openRecordingView(target)
            else setToast('找不到对应的录音，可能已被删除。')
          }
        }))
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
        const recognitionDone = live.status === 'done'
        const waitingNetwork = stopped && live.status === 'recorded' && Boolean(live.needsTranscribe)
        const activeTab = recTab === 'minutes' ? 'minutes' : 'transcript'
        const engine = (live.engine || stored?.engine) === 'local' ? 'local' : 'remote'
        const fallbackReason = live.fallbackReason || stored?.fallbackReason || ''
        return h('div', { className: 'lx-rec-current' },
          h('div', { className: 'lx-rec-head-row' },
            h('strong', null, rec.title || '录音'),
            h('span', { className: 'lx-rec-status' }, recStatusLabel(live, rec.phase)),
            (active || stopping) ? h('span', { className: 'lx-rec-time' }, fmtDuration(live.durationMs || 0)) : null
          ),
          rec.uploadError ? h('div', { className: 'lx-error' }, rec.uploadError) : null,
          rec.micMessage ? h('div', { className: 'lx-hint warn' }, rec.micMessage) : null,
          rec.micDevice && active ? h('div', { className: 'lx-hint' }, `麦克风：${rec.micDevice}`) : null,
          fallbackReason ? h('div', { className: 'lx-hint warn' }, fallbackReason) : null,
          h('div', { className: 'lx-hint' }, `转写方式：${engine === 'local' ? '本地离线（SenseVoiceSmall）' : '远程识别服务'}`),
          live.pendingSeconds > 0.5 && (live.status === 'reconnecting' || live.status === 'transcribe-waiting') ? h('div', { className: 'lx-hint warn' }, `语音识别暂时连不上，已在本机缓存 ${live.pendingSeconds} 秒音频；恢复后会自动补发转写。`) : null,
          working && live.pendingSeconds > 0.5 ? h('div', { className: 'lx-hint' }, `正在从断点继续转写，剩余约 ${Math.ceil(live.pendingSeconds)} 秒音频…`) : null,
          active && live.status === 'live' && live.pendingSeconds > 0.5 ? h('div', { className: 'lx-hint' }, `正在补发本机暂存的约 ${Math.ceil(live.pendingSeconds)} 秒音频，转写会随后追上。`) : null,
          live.error ? h('div', { className: 'lx-error' }, live.error) : null,
          waitingNetwork
            ? h('div', { className: 'lx-hint warn' }, '网络未恢复：识别尚未完成，录音已保存在本机。网络恢复后会自动补转写，全部识别完成后再生成会议纪要。')
            : null,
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
                        : !recognitionDone
                          ? '识别尚未完成：等网络恢复并完成全部识别后会自动生成会议纪要。'
                        : '录音结束后会自动生成会议纪要；也可点击“重新生成纪要”。'
                  )),
          h('div', { className: 'lx-rec-controls' },
            active ? h('button', { className: 'lx-btn', type: 'button', onClick: togglePause }, rec.paused ? '继续' : '暂停') : null,
            active || stopping ? h('button', { className: 'lx-btn primary', type: 'button', onClick: stopRecording, disabled: stopping }, stopping ? '正在停止…' : '停止并保存') : null,
            (stopped || working) && activeTab === 'transcript' ? h('button', { className: 'lx-btn primary', type: 'button', onClick: () => insertTranscriptOnly(rec), disabled: working || !transcriptText }, '插入转写文字') : null,
            (stopped || working) && activeTab === 'minutes' ? h('button', { className: 'lx-btn primary', type: 'button', onClick: () => insertMinutesOnly(rec), disabled: working || !minutes }, '插入会议纪要') : null,
            (stopped || working) ? h('button', { className: 'lx-btn', type: 'button', onClick: () => insertTranscript(rec), disabled: working || !hasContent }, '插入完整记录') : null,
            (stopped || working) ? h('button', {
              className: 'lx-btn', type: 'button', onClick: () => askAiForRecording(rec),
              disabled: working || !transcriptText || !recognitionDone,
              title: recognitionDone ? '' : '识别全部完成后才能生成会议纪要'
            }, minutes ? '重新生成纪要' : '让 AI 写会议纪要') : null,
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
        const recognitionDone = record.status === 'done'
        return h('div', { className: 'lx-rec-item', key: record.id },
          h('div', { className: 'lx-rec-item-head' },
            h('button', {
              className: 'lx-rec-title-btn', type: 'button', title: '打开录音窗口查看文字和会议纪要',
              onClick: () => { openRecordingView(record); setLibraryOpen(false) }
            }, record.title || '录音'),
            h('span', { className: 'lx-tag' }, recStatusLabel(record))
          ),
          h('div', { className: 'lx-rec-meta' },
            `${fmtDateTime(record.createdAt)} · ${fmtDuration(record.durationMs)}${note ? ` · ${note.title}` : ''}`
          ),
          record.transcript ? h('div', { className: 'lx-rec-preview' }, String(record.transcript).replace(/\s+/g, ' ').slice(0, 150)) : null,
          h('div', { className: 'lx-rec-actions' },
            h('button', { className: 'lx-btn small', type: 'button', onClick: () => { openRecordingView(record); setLibraryOpen(false) } }, '打开'),
            record.minutes ? h('button', { className: 'lx-btn small', type: 'button', onClick: () => insertMinutesOnly(record) }, '插入纪要') : null,
            h('button', { className: 'lx-btn small', type: 'button', onClick: () => insertTranscript(record), disabled: !(record.transcript || record.minutes) }, '插入全部'),
            h('button', {
              className: 'lx-btn small', type: 'button',
              onClick: () => { openRecordingView(record); setLibraryOpen(false); askAiForRecording(record) },
              disabled: !record.transcript || !recognitionDone,
              title: recognitionDone ? '' : '识别全部完成后才能生成会议纪要'
            }, record.minutes ? '重新生成纪要' : 'AI 纪要'),
            record.hasAudio
              ? h('button', { className: 'lx-btn small', type: 'button', onClick: () => { setLibraryOpen(false); openRecorder(); continueRecording(record) } }, '继续录音')
              : null,
            (record.hasAudio && (record.needsTranscribe || !record.transcript))
              ? h('button', { className: 'lx-btn small', type: 'button', onClick: () => { setLibraryOpen(false); retranscribe(record) } }, '补转写')
              : null,
            h('button', { className: 'lx-btn small danger', type: 'button', onClick: () => deleteRecordingRecord(record) }, '删除')
          ),
          record.hasAudio ? h('audio', { controls: true, preload: 'none', src: `${API}/recording/audio?id=${encodeURIComponent(record.id)}`, style: { width: '100%' } }) : null
        )
      }

      function renderRecorderPanel() {
        const active = rec && (rec.phase === 'recording' || rec.phase === 'stopping')
        const engineMode = settings.engine === 'local' ? 'local' : settings.engine === 'remote' ? 'remote' : 'auto'
        const localStatusText = localSpeech
          ? (localSpeech.ready
              ? `本地模型已就绪（${localSpeech.label || 'SenseVoiceSmall'}）`
              : `本地模型：${localSpeech.reason || '尚未就绪'}`)
          : ''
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
            h('span', { className: 'lx-panel-tag' }, '录音'),
            h('input', {
              className: 'lx-rec-title-input',
              value: rec ? (rec.title || '') : recTitle,
              placeholder: '录音标题（例如：项目周会）',
              'aria-label': '录音标题',
              onPointerDown: (e) => e.stopPropagation(),
              onMouseDown: (e) => e.stopPropagation(),
              onKeyDown: (e) => { if (e.key === 'Enter') e.currentTarget.blur() },
              onChange: (e) => {
                const value = e.target.value
                if (rec) setRec((prev) => prev ? { ...prev, title: value } : prev)
                else setRecTitle(value)
              },
              onBlur: () => { void commitRecordingTitle() }
            }),
            recBox.minimized && rec ? h('span', { className: 'lx-rec-status' }, recStatusLabel(rec.live || {}, rec.phase)) : null,
            h('div', { className: 'lx-panel-head-actions' },
              h('button', {
                className: 'lx-icon-btn', type: 'button',
                title: recBox.minimized ? '展开录音窗口' : '最小化录音窗口',
                'aria-label': recBox.minimized ? '展开录音窗口' : '最小化录音窗口',
                onClick: () => setRecBox((prev) => ({ ...prev, minimized: !prev.minimized }))
              }, icon(recBox.minimized ? 'chevronUp' : 'minus', 14)),
              h('button', {
                className: 'lx-icon-btn danger', type: 'button',
                title: '关闭录音窗口', 'aria-label': '关闭录音窗口',
                onClick: closeRecorder
              }, icon('close', 14))
            )
          ),
          h('div', { className: 'lx-rec-body' },
            recError ? h('div', { className: 'lx-error' }, recError) : null,
            rec ? renderCurrentRecorder() : null,
            h('div', { className: 'lx-rec-start' },
              h('button', {
                className: 'lx-btn primary', type: 'button', onClick: startRecording,
                disabled: Boolean(active)
              }, active ? '录音进行中…' : '开始录音'),
              rec && rec.phase === 'transcribing'
                ? h('div', { className: 'lx-hint' }, '补转写在后台进行；此时可直接开始新录音，补转写会自动让位，录音结束后从断点继续。')
                : null,
              h('div', { className: 'lx-hint' },
                selectedNote
                  ? `将关联到当前笔记《${editor.title || '未命名笔记'}》`
                  : '当前没有打开笔记；录音会保存在录音库，可在顶部“录音库”按钮里打开。'
              ),
              h('div', { className: 'lx-hint' },
                engineMode === 'local'
                  ? `转写方式：仅本地离线（SenseVoiceSmall）${localStatusText ? ` · ${localStatusText}` : ''}`
                  : engineMode === 'remote'
                    ? '转写方式：仅远程识别服务'
                    : `转写方式：自动（优先远程，连接不上时改用本地离线）${localStatusText ? ` · ${localStatusText}` : ''}`
              ),
              (engineMode === 'local' || engineMode === 'auto') && localSpeech && localSpeech.available && !localSpeech.ready
                ? h('button', {
                    className: 'lx-btn small', type: 'button', onClick: prepareLocalSpeech,
                    disabled: localBusy || Boolean(localSpeech.busy)
                  }, localBusy || localSpeech?.busy ? '正在准备本地模型…' : '准备本地模型')
                : null,
              h('div', { className: 'lx-hint' }, '录音保存在录音库，可在顶部“录音库”按钮统一查看、插入或补转写。')
            ),
          )
        )
      }

      function renderLibraryModal() {
        const q = libraryQuery.trim().toLowerCase()
        const list = [...recordings]
          .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
          .filter((item) => {
            if (!q) return true
            const note = notes.find((n) => n.id === item.noteId)
            return String(item.title || '').toLowerCase().includes(q)
              || String(item.transcript || '').toLowerCase().includes(q)
              || String(item.minutes || '').toLowerCase().includes(q)
              || String(note?.title || '').toLowerCase().includes(q)
          })
        return h('div', {
          className: 'lx-modal-mask',
          onClick: (event) => { if (event.target === event.currentTarget) setLibraryOpen(false) }
        },
          h('div', { className: 'lx-modal lx-sheet', role: 'dialog', 'aria-label': '录音库' },
            h('div', { className: 'lx-modal-head' },
              h('strong', null, '录音库'),
              h('span', { className: 'lx-badge' }, `${recordings.length} 段`),
              h('button', { className: 'lx-btn small', type: 'button', onClick: () => setLibraryOpen(false) }, '关闭')
            ),
            h('input', {
              className: 'lx-search', placeholder: '搜索录音标题、转写文字或纪要…', value: libraryQuery,
              onChange: (e) => setLibraryQuery(e.target.value), 'aria-label': '搜索录音'
            }),
            h('div', { className: 'lx-lib-list' },
              list.length
                ? list.map((item) => renderRecordingItem(item))
                : h('div', { className: 'lx-empty small' }, q ? '没有匹配的录音' : '还没有录音记录')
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
            h('div', { className: 'lx-section-title' }, 'AI 对话模型'),
            h('div', { className: 'lx-field' },
              h('label', null, '模型'),
              h('select', {
                className: 'lx-select', value: f.aiModel || '',
                onChange: (e) => update({ aiModel: e.target.value })
              },
                h('option', { value: '' }, '跟随 BISHENG 默认模型'),
                f.aiModel && !modelOptions.some((option) => option.key === f.aiModel)
                  ? h('option', { value: f.aiModel }, `${f.aiModel.replace('::', ' · ')}（当前保存）`)
                  : null,
                modelOptions.map((option) => h('option', { key: option.key, value: option.key }, option.label))
              ),
              modelStatus === 'loading' ? h('div', { className: 'lx-hint' }, '正在读取可用模型…') : null,
              modelStatus === 'error'
                ? h('div', { className: 'lx-error' },
                    modelError,
                    h('button', {
                      className: 'lx-btn small', type: 'button', style: { marginTop: '6px' },
                      onClick: () => loadModelCatalog(true)
                    }, '重试')
                  )
                : null,
              modelStatus === 'ready' && modelError ? h('div', { className: 'lx-hint warn' }, modelError) : null,
              h('div', { className: 'lx-hint' }, '当对话提示“本轮运行失败 Upstream model request failed”时，可在这里切换到其他可用模型；保存后会对本工作台的 AI 对话生效。')
            ),
            h('div', { className: 'lx-section-title' }, '录音转写方式'),
            h('div', { className: 'lx-grid-2' },
              h('div', { className: 'lx-field' },
                h('label', null, '转写引擎'),
                h('select', {
                  className: 'lx-select', value: f.engine || 'auto',
                  onChange: (e) => update({ engine: e.target.value })
                },
                  h('option', { value: 'auto' }, '自动（优先远程，连接不上时改用本地离线）'),
                  h('option', { value: 'remote' }, '仅远程服务（FunASR WebSocket）'),
                  h('option', { value: 'local' }, '仅本地离线（SenseVoiceSmall）')
                )
              ),
              h('label', { className: 'lx-check', style: { marginTop: '19px' } },
                h('input', { type: 'checkbox', checked: f.vad !== false, onChange: (e) => update({ vad: e.target.checked }) }),
                '人声检测分段（跳过静音）'
              )
            ),
            h('div', { className: 'lx-hint' }, '本地离线转写使用 BISHENG 内置的本地语音模型（SenseVoiceSmall），音频不离开本机；自动模式下远程服务连不上时会自动改用本地模型继续转写。人声检测会在本地实时转写和补转写时跳过静音段。'),
            localSpeech
              ? h('div', { className: localSpeech.ready ? 'lx-hint' : 'lx-hint warn' },
                  localSpeech.ready
                    ? `本地离线转写可用：${localSpeech.label || 'SenseVoiceSmall'}（${localSpeech.phase === 'ready' ? '已就绪' : '待唤醒'}）`
                    : `本地离线转写：${localSpeech.reason || '尚未就绪'}`
                )
              : h('div', { className: 'lx-hint' }, '正在读取本地离线转写状态…'),
            localSpeech && localSpeech.available && !localSpeech.ready
              ? h('button', {
                  className: 'lx-btn small', type: 'button', onClick: prepareLocalSpeech,
                  disabled: localBusy || Boolean(localSpeech.busy)
                }, localBusy || localSpeech?.busy ? '正在准备本地模型…' : '准备本地模型')
              : null,
            h('div', { className: 'lx-section-title' }, '远程语音识别服务（FunASR）'),
            h('div', { className: 'lx-hint' }, '两种远程识别服务各自保存地址和 token；默认值来自安装时随包提供的配置，均只保存在本机，由本机服务连接语音识别，不会显示在界面或写入前端。选择“仅本地离线”时不会使用这里的地址。'),
            h('div', { className: 'lx-grid-2' },
              h('div', { className: 'lx-field' },
                h('label', null, '识别协议'),
                h('select', { className: 'lx-select', value: f.protocol, onChange: (e) => update({ protocol: e.target.value }) },
                  h('option', { value: '2pass' }, 'FunASR 2pass'),
                  h('option', { value: 'nano' }, 'Fun-ASR-Nano（支持说话人分离）')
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

      const aiDocked = Boolean(aiOpen && aiBox.docked && !aiBox.minimized)
      return h('div', {
        className: `lx-root${aiDocked ? ' ai-docked' : ''}`,
        ref: rootRef,
        style: {
          '--lx-toolbar-h': `${toolbarHeight}px`,
          '--lx-ai-w': `${aiBox.w != null ? aiBox.w : 360}px`
        }
      },
        h('style', null, CSS),
        h('header', { className: 'lx-toolbar', ref: toolbarRef },
          h('button', {
            className: 'lx-icon-btn', type: 'button',
            title: sideCollapsed ? '显示笔记列表' : '隐藏笔记列表',
            'aria-label': sideCollapsed ? '显示笔记列表' : '隐藏笔记列表',
            'aria-pressed': !sideCollapsed,
            onClick: () => setSideCollapsed((v) => !v)
          }, icon('sidebar', 16)),
          h('div', { className: 'lx-brand' },
            h('strong', null, '灵犀笔记'),
            h('small', null, '分类整理 · 录音转写 · AI 辅助')
          ),
          h('div', { className: 'lx-actions' },
            h('button', { className: 'lx-btn primary', type: 'button', onClick: createNote, title: '新建笔记' }, '＋ 新建'),
            h('button', { className: 'lx-btn', type: 'button', onClick: openRecorder }, rec && (rec.phase === 'recording' || rec.phase === 'stopping') ? '● 录音中' : '录音'),
            h('button', {
              className: 'lx-btn', type: 'button', title: '打开录音库',
              onClick: () => setLibraryOpen(true)
            }, '录音库', h('span', { className: 'lx-badge' }, `${recordings.length}`)),
            h('button', { className: 'lx-btn', type: 'button', onClick: openAiPanel }, 'AI 助手'),
            h('div', { className: 'lx-menu-wrap' },
              h('button', {
                className: 'lx-btn', type: 'button', 'aria-haspopup': 'menu', 'aria-expanded': menuOpen,
                onClick: () => setMenuOpen((v) => !v)
              }, '菜单'),
              menuOpen
                ? h('div', { className: 'lx-menu', role: 'menu' },
                    h('button', {
                      className: 'lx-menu-item', type: 'button', role: 'menuitem',
                      onClick: () => { setMenuOpen(false); openSettings() }
                    }, '设置'),
                    h('button', {
                      className: 'lx-menu-item', type: 'button', role: 'menuitem',
                      onClick: () => { setMenuOpen(false); exportAll() }
                    }, '导出全部'),
                    h('button', {
                      className: 'lx-menu-item', type: 'button', role: 'menuitem', disabled: importBusy,
                      onClick: () => { setMenuOpen(false); importAll() }
                    }, importBusy ? '导入中…' : '导入')
                  )
                : null
            )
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
          : h('div', { className: `lx-main${sideCollapsed ? ' side-collapsed' : ''}` },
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
          className: `lx-ai${aiBox.docked ? ' docked' : ''}${aiBox.minimized ? ' minimized' : ''}`,
          style: aiBox.docked
            ? {
                display: aiOpen ? 'flex' : 'none',
                ...(aiBox.w != null && !aiBox.minimized ? { width: aiBox.w } : {})
              }
            : {
                ...(aiBox.x != null && aiBox.y != null ? { left: aiBox.x, top: aiBox.y, right: 'auto', bottom: 'auto' } : {}),
                ...(!aiBox.minimized && aiBox.w != null ? { width: aiBox.w } : {}),
                ...(!aiBox.minimized && aiBox.h != null ? { height: aiBox.h } : {}),
                display: aiOpen ? 'flex' : 'none'
              },
          'aria-label': 'AI 助手'
        },
          aiBox.docked && !aiBox.minimized
            ? h('div', {
                className: 'lx-ai-resize lx-ai-resize-left', title: '拖动调整宽度',
                onPointerDown: (e) => startAiResize(e, 'left')
              })
            : null,
          !aiBox.docked && !aiBox.minimized
            ? h(React.Fragment, null,
                h('div', {
                  className: 'lx-ai-resize lx-ai-resize-left', title: '拖动调整宽度',
                  onPointerDown: (e) => startAiResize(e, 'left')
                }),
                h('div', {
                  className: 'lx-ai-resize lx-ai-resize-top', title: '拖动调整高度',
                  onPointerDown: (e) => startAiResize(e, 'top')
                }),
                h('div', {
                  className: 'lx-ai-resize lx-ai-resize-corner', title: '拖动调整大小',
                  onPointerDown: (e) => startAiResize(e, 'both')
                })
              )
            : null,
          h('div', {
            className: 'lx-ai-head',
            title: aiBox.docked ? '已固定在工作台右侧' : '拖动标题栏移动窗口',
            onPointerDown: (e) => { if (!aiBox.docked) beginDrag(e, setAiBox, aiElRef) }
          },
            h('strong', null, 'AI 助手'),
            h('small', null,
              selectedNote
                ? `当前笔记：${editor.title || '未命名笔记'}${aiHint ? ` · ${aiHint}` : ''}`
                : (aiHint || '基于 BISHENG 会话')
            ),
            h('div', { className: 'lx-panel-head-actions' },
              h('button', {
                className: 'lx-icon-btn', type: 'button',
                title: aiBox.docked ? '恢复为浮动窗口' : '固定到右侧边栏',
                'aria-label': aiBox.docked ? '恢复为浮动窗口' : '固定到右侧边栏',
                'aria-pressed': aiBox.docked,
                onClick: toggleAiDock
              }, icon('sidebarRight', 15)),
              h('button', {
                className: 'lx-btn small', type: 'button', disabled: aiBusy,
                title: '在本工作台新建一个 AI 对话',
                onClick: startNewConversation
              }, aiBusy ? '新建中…' : '新建对话'),
              h('button', {
                className: 'lx-icon-btn', type: 'button',
                title: aiBox.minimized ? '展开 AI 助手窗口' : '最小化 AI 助手窗口',
                'aria-label': aiBox.minimized ? '展开 AI 助手窗口' : '最小化 AI 助手窗口',
                onClick: () => setAiBox((prev) => ({ ...prev, minimized: !prev.minimized }))
              }, icon(aiBox.minimized ? 'chevronUp' : 'minus', 14)),
              h('button', {
                className: 'lx-icon-btn danger', type: 'button',
                title: '关闭 AI 助手窗口', 'aria-label': '关闭 AI 助手窗口',
                onClick: () => setAiOpen(false)
              }, icon('close', 14))
            )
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
        libraryOpen ? renderLibraryModal() : null,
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

    return {
      apply,
      inject: ['desktopWorkbenches', 'sessions', 'conversation'],
      markdown: { render: renderMarkdown },
      editorSync: { reconcile: reconcileEditorWithServer },
      microphone: { acquire: acquireMicrophoneStream }
    }
  }
})

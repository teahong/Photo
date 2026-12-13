"""학교 계정용 포토부스 연결 도우미. Python 표준 라이브러리만 사용합니다."""
import json
from pathlib import Path
import re
import secrets
import threading
import tkinter as tk
from tkinter import ttk, messagebox
from urllib.request import Request, urlopen
import webbrowser

ROOT = Path(__file__).resolve().parent.parent
CONFIG = ROOT / 'js' / 'config.js'
SCRIPT = ROOT / 'gas' / 'Code.gs'
ENDPOINT = r'https://script\.google\.com/macros/s/[A-Za-z0-9_-]+/exec'


def field(key):
    return re.compile(r"(?m)^(\s*" + key + r":\s*)'([^']*)'")


def read(key):
    return field(key).search(CONFIG.read_text(encoding='utf8')).group(2)


def save(key, value):
    source = CONFIG.read_text(encoding='utf8')
    pattern = field(key)
    if len(pattern.findall(source)) != 1:
        raise ValueError('config.js 설정 형식을 확인하세요.')
    modified = pattern.sub(lambda m: m[1] + "'" + value + "'", source)
    tmp = CONFIG.with_suffix('.js.tmp')
    tmp.write_text(modified, encoding='utf8')
    tmp.replace(CONFIG)


def generate():
    token = read('gasToken')
    if not token:
        token = secrets.token_hex(32)
        save('gasToken', token)
    if not re.fullmatch('[a-zA-Z0-9_-]{32,128}', token):
        raise ValueError('설정된 토큰 형식을 확인하세요.')
    code = SCRIPT.read_text(encoding='utf8')
    return re.sub(r"(?m)^const TOKEN = .*?;$", "const TOKEN = '" + token + "';", code)


def check(url):
    if not re.fullmatch(ENDPOINT, url):
        raise ValueError('Google 웹 앱의 /exec 주소를 붙여넣으세요.')
    token = read('gasToken')
    if not token:
        raise ValueError('먼저 1단계에서 코드를 복사하세요.')
    body = json.dumps({'token': token, 'action': 'check'}).encode()
    request = Request(url, data=body, headers={'Content-Type': 'text/plain;charset=utf-8'})
    with urlopen(request, timeout=20) as response:
        data = json.load(response)
    if data.get('ok') is not True or data.get('service') != 'cheongcheon-photo-v1':
        raise ValueError('setup 실행 여부와 복사한 코드의 배포 버전을 확인하세요.')
    save('gasUrl', url)


def main():
    win = tk.Tk()
    win.title('청천 AI 포토부스  |  구글 연결')
    win.configure(bg='#eff7ff')
    win.option_add('*Font', ('맑은 고딕', 11))
    win.columnconfigure(0, weight=1)

    def label(text, title=False):
        item = tk.Label(win, text=text, bg='#eff7ff', fg='#183966', justify='left',
                        font=('맑은 고딕', 14 if title else 11, 'bold' if title else 'normal'))
        item.grid(sticky='w', padx=24, pady=(15 if title else 4, 4))
        return item

    def copy():
        try:
            code = generate()
            win.clipboard_clear()
            win.clipboard_append(code)
            win.update_idletasks()
            status.configure(text='복사 완료 · 학교 계정의 새 Code.gs에 붙여넣으세요.')
        except Exception:
            messagebox.showerror('복사 실패','js/config.js와 gas/Code.gs 파일 및 쓰기 권한을 확인하세요.')

    def copy_env(key):
        value = read(key)
        if not value:
            status.configure(text='먼저 위의 구글 연결 설정을 완료하세요.')
            return
        win.clipboard_clear()
        win.clipboard_append(value)
        win.update_idletasks()
        status.configure(text='복사했습니다. Vercel의 Value 칸에만 붙여넣으세요.')

    def finish(msg, success):
        connect.configure(state='normal')
        entry.configure(state='normal')
        status.configure(text=msg, fg='#077357' if success else '#a32d2d')

    def verify(url):
        try:
            check(url)
        except json.JSONDecodeError:
            msg = '로그인 화면이 반환됐습니다. 배포 권한과 학교 정책을 확인하세요.'
        except ValueError as error:
            msg = str(error)
        except Exception:
            msg = '연결 실패 · 인터넷, 웹 앱 주소, 액세스 권한, 파일 쓰기 권한을 확인하세요.'
        else:
            win.after(0, finish, '연결 확인 및 저장 완료 · 포토부스에서 Ctrl + F5를 누르세요.', True)
            return
        win.after(0, finish, msg, False)

    def start():
        url = entry.get().strip()
        if not re.fullmatch(ENDPOINT, url):
            finish('주소가 올바르지 않습니다. /exec로 끝나는 웹 앱 URL을 복사하세요.', False)
            return
        connect.configure(state='disabled')
        entry.configure(state='disabled')
        status.configure(text='학교 시트와 드라이브 폴더에 접근할 수 있는지 확인 중…')
        threading.Thread(target=verify,args=(url,),daemon=True).start()

    label('1   학교 계정에서 새 Apps Script 프로젝트 만들기', True)
    label('코드를 복사하고 Apps Script에서 새 프로젝트를 여세요.\nCode.gs 본문을 클릭한 다음 Ctrl+A → Ctrl+V → Ctrl+S 순서로 누르세요.')
    row=tk.Frame(win,bg='#eff7ff')
    row.grid(sticky='ew', padx=24, pady=6)
    ttk.Button(row,text='① 연결 코드 복사',command=copy).pack(side='left',ipady=6)
    ttk.Button(row,text='② Apps Script 열기',command=lambda:webbrowser.open('https://script.google.com/home')).pack(side='left',padx=12,ipady=6)
    label('2   setup 실행 후 웹 앱으로 배포하기', True)
    label('함수 목록에서 setup → 실행 → 학교 계정 권한 검토 및 승인\n기록 시트와 사진 폴더 주소가 실행 로그에 표시됩니다.\n배포 → 새 배포 → 웹 앱 → 나로 실행 → 모든 사용자 → 배포')
    label('학교에서 익명 웹 앱을 허용할 때만 배포하세요. 시트와 폴더는 비공개로 유지하세요.\n복사한 코드에는 연결 토큰이 있습니다. 다른 사람과 공유하지 마세요.')
    label('3   웹 앱 URL을 붙여넣고 연결하기', True)
    entry=ttk.Entry(win,width=62)
    entry.grid(sticky='ew',padx=24,pady=6,ipady=6)
    entry.insert(0,read('gasUrl'))
    connect=ttk.Button(win,text='연결 검사 후 저장',command=start)
    connect.grid(sticky='ew',padx=24,pady=6,ipady=8)
    status=label('학생 정보와 사진은 보내지 않습니다. 검사에 성공하면 주소가 자동으로 저장됩니다.')
    status.grid_configure(pady=(8,22))
    label('Vercel 배포용 · 기존 연결 값 복사', True)
    variables = tk.Frame(win, bg='#eff7ff')
    variables.grid(sticky='ew', padx=24, pady=(4,16))
    for key, name in [('gasUrl', 'GAS_URL'), ('gasToken', 'GAS_TOKEN')]:
        ttk.Button(variables, text=name+' 복사', command=lambda k=key: copy_env(k)).pack(side='left', padx=(0,10), ipady=5)
    ttk.Button(variables, text='클립보드 비우기', command=win.clipboard_clear).pack(side='left',ipady=5)
    win.mainloop()


if __name__ == '__main__':
    main()

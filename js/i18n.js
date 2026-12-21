/* ==========================================================================
   Heli-Harvest Auto-Detect Internationalization & UI Translation Engine
   - Auto-detects OS / browser language on first launch (navigator.languages)
   - Remembers manual selection in localStorage ('hh_lang')
   - Losslessly translates menus, modals, hangar, options, MP lobby & HUD
   ========================================================================== */
(function () {
  'use strict';

  const LANGS = [
    { code: 'en', label: 'English', short: 'EN' },
    { code: 'es', label: 'Español', short: 'ES' },
    { code: 'fr', label: 'Français', short: 'FR' },
    { code: 'de', label: 'Deutsch', short: 'DE' },
    { code: 'pt', label: 'Português', short: 'PT' },
    { code: 'ja', label: '日本語', short: 'JA' },
    { code: 'ko', label: '한국어', short: 'KO' },
    { code: 'zh', label: '简体中文', short: 'ZH' }
  ];

  const SUPPORTED = new Set(LANGS.map((l) => l.code));

  // Exact-match UI dictionary (key = normalized English source string)
  const DICT = {
    es: {
      'PLAY': 'JUGAR',
      'Loading...': 'Cargando...',
      'MULTIPLAYER (CO-OP)': 'MULTIJUGADOR (CO-OP)',
      'OPTIONS': 'OPCIONES',
      'Music': 'Música',
      'Credits': 'Créditos',
      'Close': 'Cerrar',
      'Back': 'Volver',
      '← Back': '← Volver',
      'Done': 'Listo',
      'Cancel': 'Cancelar',
      'Confirm': 'Confirmar',
      'Select Pilot': 'Elegir Piloto',
      'Select Flight Controls': 'Elegir Controles de Vuelo',
      'Choose how you want to fly. You can switch anytime in the Pause Menu.': 'Elige cómo quieres volar. Puedes cambiarlo en cualquier momento en el Menú de Pausa.',
      'Keyboard & Mouse': 'Teclado y Ratón',
      'WASD cyclic, Shift/Ctrl collective & mouse free-look': 'Cíclico WASD, colectivo Shift/Ctrl y cámara libre con ratón',
      'Xbox Controller': 'Mando Xbox',
      'Plug in Xbox / USB controller & configure bindings': 'Conecta un mando Xbox / USB y configura los controles',
      'Connect Controller': 'Conectar Mando',
      'Select Flight Mode': 'Elegir Modo de Vuelo',
      'Acro Mode': 'Modo Acro',
      'Arcade Mode': 'Modo Arcade',
      'Kid Mode': 'Modo Infantil',
      'Full manual cyclic, yaw & collective helicopter control for maximum agility and realism.': 'Control manual completo de cíclico, guiñada y colectivo para máxima agilidad y realismo.',
      'Manual collective & yaw with aggressive instant self-leveling when sticks are released (max 35° bank).': 'Colectivo y guiñada manuales con autonivelación instantánea al soltar los mandos (máx. 35°).',
      'Auto-hover, gentle directional steering, and one-button takeoff & land.': 'Vuelo estacionario automático, dirección suave y despegue/aterrizaje con un botón.',
      'START SHIFT': 'INICIAR TURNO',
      'EQUIPPED': 'EQUIPADO',
      'EQUIP': 'EQUIPAR',
      'OWNED': 'EN PROPIEDAD',
      'LOCKED': 'BLOQUEADO',
      'SPEED': 'VELOCIDAD',
      'LOAD CAPACITY': 'CAPACIDAD',
      'HANDLING': 'MANEJO',
      'LIVERIES': 'PINTURAS',
      'PAUSED': 'PAUSADO',
      'Resume': 'Reanudar',
      'Options': 'Opciones',
      'Restart Shift': 'Reiniciar Turno',
      'Return to Hangar': 'Volver al Hangar',
      'Return to Main Menu': 'Menú Principal',
      'Main Menu': 'Menú Principal',
      'End Shift Early': 'Terminar Turno',
      'Instant Replay': 'Repetición Instantánea',
      'Audio': 'Audio',
      'Controls': 'Controles',
      'Display': 'Pantalla',
      'Master Volume': 'Volumen General',
      'Music Volume': 'Volumen de Música',
      'SFX Volume': 'Efectos (SFX)',
      'Radio Dialogue': 'Radio / Diálogos',
      'Flight Mode': 'Modo de Vuelo',
      'Control Scheme': 'Esquema de Controles',
      'Invert Camera Y': 'Invertir Cámara Y',
      'Flight Assists': 'Asistencias de Vuelo',
      'HOST ROOM': 'CREAR SALA',
      'JOIN ROOM': 'UNIRSE A SALA',
      'BROWSE ROOMS': 'BUSCAR SALAS',
      'PUBLIC ROOM': 'SALA PÚBLICA',
      'START MATCH': 'INICIAR PARTIDA',
      'BACK TO HANGAR': 'VOLVER AL HANGAR',
      'WORK OVERTIME': 'HORAS EXTRAS',
      'COLLECT PAYCHECK': 'COBRAR PAGA',
      'SHIFT COMPLETE': 'TURNO COMPLETADO',
      'RESTART': 'REINICIAR',
      'Language': 'Idioma'
    },
    fr: {
      'PLAY': 'JOUER',
      'Loading...': 'Chargement...',
      'MULTIPLAYER (CO-OP)': 'MULTIJOUEUR (CO-OP)',
      'OPTIONS': 'OPTIONS',
      'Music': 'Musique',
      'Credits': 'Crédits',
      'Close': 'Fermer',
      'Back': 'Retour',
      '← Back': '← Retour',
      'Done': 'Terminé',
      'Cancel': 'Annuler',
      'Confirm': 'Confirmer',
      'Select Pilot': 'Choisir Pilote',
      'Select Flight Controls': 'Choisir les Commandes',
      'Choose how you want to fly. You can switch anytime in the Pause Menu.': 'Choisissez comment piloter. Modifiable à tout moment dans le menu Pause.',
      'Keyboard & Mouse': 'Clavier et Souris',
      'WASD cyclic, Shift/Ctrl collective & mouse free-look': 'Cyclique ZQSD/WASD, collectif Maj/Ctrl et caméra souris',
      'Xbox Controller': 'Manette Xbox',
      'Plug in Xbox / USB controller & configure bindings': 'Branchez une manette Xbox / USB et configurez les touches',
      'Connect Controller': 'Connecter la Manette',
      'Select Flight Mode': 'Choisir le Mode de Vol',
      'Acro Mode': 'Mode Acro',
      'Arcade Mode': 'Mode Arcade',
      'Kid Mode': 'Mode Enfant',
      'Full manual cyclic, yaw & collective helicopter control for maximum agility and realism.': 'Contrôle manuel complet du cyclique, lacet et collectif pour un réalisme maximal.',
      'Manual collective & yaw with aggressive instant self-leveling when sticks are released (max 35° bank).': 'Collectif et lacet manuels avec stabilisation automatique instantanée (inclinaison max 35°).',
      'Auto-hover, gentle directional steering, and one-button takeoff & land.': 'Vol stationnaire auto, direction douce et décollage/atterrissage en un bouton.',
      'START SHIFT': 'DÉMARRER LE POSTE',
      'EQUIPPED': 'ÉQUIPÉ',
      'EQUIP': 'ÉQUIPER',
      'OWNED': 'POSSÉDÉ',
      'LOCKED': 'VERROUILLÉ',
      'SPEED': 'VITESSE',
      'LOAD CAPACITY': 'CAPACITÉ',
      'HANDLING': 'MANIABILITÉ',
      'LIVERIES': 'LIVRÉES',
      'PAUSED': 'PAUSE',
      'Resume': 'Reprendre',
      'Options': 'Options',
      'Restart Shift': 'Recommencer',
      'Return to Hangar': 'Retour au Hangar',
      'Return to Main Menu': 'Menu Principal',
      'Main Menu': 'Menu Principal',
      'End Shift Early': 'Terminer le Poste',
      'Instant Replay': 'Ralenti Instantané',
      'Audio': 'Audio',
      'Controls': 'Commandes',
      'Display': 'Affichage',
      'Master Volume': 'Volume Principal',
      'Music Volume': 'Volume Musique',
      'SFX Volume': 'Effets Sonores',
      'Radio Dialogue': 'Voix Radio',
      'Flight Mode': 'Mode de Vol',
      'Control Scheme': 'Type de Commandes',
      'Invert Camera Y': 'Inverser Caméra Y',
      'Flight Assists': 'Aides au Vol',
      'HOST ROOM': 'CRÉER UN SALON',
      'JOIN ROOM': 'REJOINDRE',
      'BROWSE ROOMS': 'PARCOURIR LES SALONS',
      'PUBLIC ROOM': 'SALON PUBLIC',
      'START MATCH': 'LANCER LA PARTIE',
      'BACK TO HANGAR': 'RETOUR AU HANGAR',
      'WORK OVERTIME': 'HEURES SUPPLÉMENTAIRES',
      'COLLECT PAYCHECK': 'ENCAISSER LA PAIE',
      'SHIFT COMPLETE': 'POSTE TERMINÉ',
      'RESTART': 'RECOMMENCER',
      'Language': 'Langue'
    },
    de: {
      'PLAY': 'SPIELEN',
      'Loading...': 'Laden...',
      'MULTIPLAYER (CO-OP)': 'MEHRSPIELER (KO-OP)',
      'OPTIONS': 'OPTIONEN',
      'Music': 'Musik',
      'Credits': 'Credits',
      'Close': 'Schließen',
      'Back': 'Zurück',
      '← Back': '← Zurück',
      'Done': 'Fertig',
      'Cancel': 'Abbrechen',
      'Confirm': 'Bestätigen',
      'Select Pilot': 'Pilot wählen',
      'Select Flight Controls': 'Flugsteuerung wählen',
      'Choose how you want to fly. You can switch anytime in the Pause Menu.': 'Wähle deine Steuerung. Jederzeit im Pausenmenü änderbar.',
      'Keyboard & Mouse': 'Tastatur & Maus',
      'WASD cyclic, Shift/Ctrl collective & mouse free-look': 'WASD Zyklisch, Shift/Strg Kollektiv & freie Mauskamera',
      'Xbox Controller': 'Xbox-Controller',
      'Plug in Xbox / USB controller & configure bindings': 'Xbox-/USB-Controller anschließen & Tasten belegen',
      'Connect Controller': 'Controller verbinden',
      'Select Flight Mode': 'Flugmodus wählen',
      'Acro Mode': 'Acro-Modus',
      'Arcade Mode': 'Arcade-Modus',
      'Kid Mode': 'Kinder-Modus',
      'Full manual cyclic, yaw & collective helicopter control for maximum agility and realism.': 'Volle manuelle Hubschraubersteuerung für maximale Wendigkeit und Realismus.',
      'Manual collective & yaw with aggressive instant self-leveling when sticks are released (max 35° bank).': 'Manueller Kollektiv & Gier mit sofortiger Selbststabilisierung (max. 35° Neigung).',
      'Auto-hover, gentle directional steering, and one-button takeoff & land.': 'Auto-Schwebeflug, sanfte Steuerung und Ein-Knopf-Start & Landung.',
      'START SHIFT': 'SCHICHT STARTEN',
      'EQUIPPED': 'AUSGERÜSTET',
      'EQUIP': 'AUSRÜSTEN',
      'OWNED': 'IM BESITZ',
      'LOCKED': 'GESPERRT',
      'SPEED': 'GESCHWINDIGKEIT',
      'LOAD CAPACITY': 'TRAGLAST',
      'HANDLING': 'HANDLING',
      'LIVERIES': 'LACKIERUNGEN',
      'PAUSED': 'PAUSIERT',
      'Resume': 'Fortsetzen',
      'Options': 'Optionen',
      'Restart Shift': 'Schicht neu starten',
      'Return to Hangar': 'Zurück zum Hangar',
      'Return to Main Menu': 'Hauptmenü',
      'Main Menu': 'Hauptmenü',
      'End Shift Early': 'Schicht beenden',
      'Instant Replay': 'Sofort-Wiederholung',
      'Audio': 'Audio',
      'Controls': 'Steuerung',
      'Display': 'Anzeige',
      'Master Volume': 'Gesamtlautstärke',
      'Music Volume': 'Musiklautstärke',
      'SFX Volume': 'Effektlautstärke',
      'Radio Dialogue': 'Funkdialoge',
      'Flight Mode': 'Flugmodus',
      'Control Scheme': 'Steuerungsart',
      'Invert Camera Y': 'Kamera Y umkehren',
      'Flight Assists': 'Flughilfen',
      'HOST ROOM': 'RAUM ERSTELLEN',
      'JOIN ROOM': 'RAUM BEITRETEN',
      'BROWSE ROOMS': 'RÄUME DURCHSUCHEN',
      'PUBLIC ROOM': 'ÖFFENTLICHER RAUM',
      'START MATCH': 'MATCH STARTEN',
      'BACK TO HANGAR': 'ZURÜCK ZUM HANGAR',
      'WORK OVERTIME': 'ÜBERSTUNDEN',
      'COLLECT PAYCHECK': 'LOHN ABHOLEN',
      'SHIFT COMPLETE': 'SCHICHT ABGESCHLOSSEN',
      'RESTART': 'NEUSTART',
      'Language': 'Sprache'
    },
    pt: {
      'PLAY': 'JOGAR',
      'Loading...': 'Carregando...',
      'MULTIPLAYER (CO-OP)': 'MULTIJOGADOR (CO-OP)',
      'OPTIONS': 'OPÇÕES',
      'Music': 'Música',
      'Credits': 'Créditos',
      'Close': 'Fechar',
      'Back': 'Voltar',
      '← Back': '← Voltar',
      'Done': 'Concluir',
      'Cancel': 'Cancelar',
      'Confirm': 'Confirmar',
      'Select Pilot': 'Escolher Piloto',
      'Select Flight Controls': 'Escolher Controles de Voo',
      'Choose how you want to fly. You can switch anytime in the Pause Menu.': 'Escolha como deseja voar. Você pode mudar a qualquer momento no Menu de Pausa.',
      'Keyboard & Mouse': 'Teclado e Mouse',
      'WASD cyclic, Shift/Ctrl collective & mouse free-look': 'Cíclico WASD, coletivo Shift/Ctrl e câmera livre no mouse',
      'Xbox Controller': 'Controle Xbox',
      'Plug in Xbox / USB controller & configure bindings': 'Conecte um controle Xbox / USB e configure os botões',
      'Connect Controller': 'Conectar Controle',
      'Select Flight Mode': 'Escolher Modo de Voo',
      'Acro Mode': 'Modo Acro',
      'Arcade Mode': 'Modo Arcade',
      'Kid Mode': 'Modo Infantil',
      'Full manual cyclic, yaw & collective helicopter control for maximum agility and realism.': 'Controle manual total de cíclico, guinada e coletivo para máxima agilidade e realismo.',
      'Manual collective & yaw with aggressive instant self-leveling when sticks are released (max 35° bank).': 'Coletivo e guinada manuais com autonivelamento instantâneo ao soltar os comandos (máx. 35°).',
      'Auto-hover, gentle directional steering, and one-button takeoff & land.': 'Pairar automático, direção suave e decolagem/pouso com um botão.',
      'START SHIFT': 'INICIAR TURNO',
      'EQUIPPED': 'EQUIPADO',
      'EQUIP': 'EQUIPAR',
      'OWNED': 'ADQUIRIDO',
      'LOCKED': 'BLOQUEADO',
      'SPEED': 'VELOCIDADE',
      'LOAD CAPACITY': 'CAPACIDADE',
      'HANDLING': 'MANOBRA',
      'LIVERIES': 'PINTURAS',
      'PAUSED': 'PAUSADO',
      'Resume': 'Continuar',
      'Options': 'Opções',
      'Restart Shift': 'Reiniciar Turno',
      'Return to Hangar': 'Voltar ao Hangar',
      'Return to Main Menu': 'Menu Principal',
      'Main Menu': 'Menu Principal',
      'End Shift Early': 'Encerrar Turno',
      'Instant Replay': 'Replay Instantâneo',
      'Audio': 'Áudio',
      'Controls': 'Controles',
      'Display': 'Vídeo',
      'Master Volume': 'Volume Geral',
      'Music Volume': 'Volume da Música',
      'SFX Volume': 'Efeitos (SFX)',
      'Radio Dialogue': 'Diálogos de Rádio',
      'Flight Mode': 'Modo de Voo',
      'Control Scheme': 'Esquema de Controles',
      'Invert Camera Y': 'Inverter Câmera Y',
      'Flight Assists': 'Assistências de Voo',
      'HOST ROOM': 'CRIAR SALA',
      'JOIN ROOM': 'ENTRAR NA SALA',
      'BROWSE ROOMS': 'PROCURAR SALAS',
      'PUBLIC ROOM': 'SALA PÚBLICA',
      'START MATCH': 'INICIAR PARTIDA',
      'BACK TO HANGAR': 'VOLTAR AO HANGAR',
      'WORK OVERTIME': 'HORA EXTRA',
      'COLLECT PAYCHECK': 'RECEBER PAGAMENTO',
      'SHIFT COMPLETE': 'TURNO CONCLUÍDO',
      'RESTART': 'REINICIAR',
      'Language': 'Idioma'
    },
    ja: {
      'PLAY': 'プレイ',
      'Loading...': '読み込み中...',
      'MULTIPLAYER (CO-OP)': 'マルチプレイ (協力)',
      'OPTIONS': 'オプション',
      'Music': '音楽',
      'Credits': 'クレジット',
      'Close': '閉じる',
      'Back': '戻る',
      '← Back': '← 戻る',
      'Done': '完了',
      'Cancel': 'キャンセル',
      'Confirm': '確定',
      'Select Pilot': 'パイロット選択',
      'Select Flight Controls': '操作方法を選択',
      'Choose how you want to fly. You can switch anytime in the Pause Menu.': '操作方法を選んでください。ポーズメニューからいつでも変更できます。',
      'Keyboard & Mouse': 'キーボード＆マウス',
      'WASD cyclic, Shift/Ctrl collective & mouse free-look': 'WASD操縦、Shift/Ctrlコレクティブ、マウス視点',
      'Xbox Controller': 'Xbox コントローラー',
      'Plug in Xbox / USB controller & configure bindings': 'Xbox / USBコントローラーを接続して設定',
      'Connect Controller': 'コントローラー接続',
      'Select Flight Mode': 'フライトモード選択',
      'Acro Mode': 'アクロモード',
      'Arcade Mode': 'アーケードモード',
      'Kid Mode': 'キッズモード',
      'Full manual cyclic, yaw & collective helicopter control for maximum agility and realism.': '完全マニュアル操縦によるリアルで俊敏なヘリ操作。',
      'Manual collective & yaw with aggressive instant self-leveling when sticks are released (max 35° bank).': 'スティックを離すと即座に水平に戻るアシスト付き操縦（最大35°）。',
      'Auto-hover, gentle directional steering, and one-button takeoff & land.': '自動ホバリング、簡単操作、ワンボタン離着陸。',
      'START SHIFT': 'シフト開始',
      'EQUIPPED': '装備中',
      'EQUIP': '装備する',
      'OWNED': '所有済み',
      'LOCKED': '未解放',
      'SPEED': 'スピード',
      'LOAD CAPACITY': '積載量',
      'HANDLING': '操作性',
      'LIVERIES': 'カラーリング',
      'PAUSED': '一時停止',
      'Resume': '再開',
      'Options': 'オプション',
      'Restart Shift': 'シフトをやり直す',
      'Return to Hangar': 'ハンガーへ戻る',
      'Return to Main Menu': 'メインメニューへ',
      'Main Menu': 'メインメニュー',
      'End Shift Early': 'シフトを終了',
      'Instant Replay': 'インスタントリプレイ',
      'Audio': 'オーディオ',
      'Controls': '操作',
      'Display': '表示',
      'Master Volume': 'マスター音量',
      'Music Volume': 'BGM音量',
      'SFX Volume': '効果音音量',
      'Radio Dialogue': '無線ボイス',
      'Flight Mode': 'フライトモード',
      'Control Scheme': '操作方式',
      'Invert Camera Y': 'カメラY軸反転',
      'Flight Assists': 'フライトアシスト',
      'HOST ROOM': 'ルーム作成',
      'JOIN ROOM': 'ルーム参加',
      'BROWSE ROOMS': 'ルーム一覧',
      'PUBLIC ROOM': '公開ルーム',
      'START MATCH': 'マッチ開始',
      'BACK TO HANGAR': 'ハンガーへ戻る',
      'WORK OVERTIME': '残業する',
      'COLLECT PAYCHECK': '報酬を受け取る',
      'SHIFT COMPLETE': 'シフト完了',
      'RESTART': 'リスタート',
      'Language': '言語'
    },
    ko: {
      'PLAY': '플레이',
      'Loading...': '로딩 중...',
      'MULTIPLAYER (CO-OP)': '멀티플레이 (협동)',
      'OPTIONS': '설정',
      'Music': '음악',
      'Credits': '크레딧',
      'Close': '닫기',
      'Back': '뒤로',
      '← Back': '← 뒤로',
      'Done': '완료',
      'Cancel': '취소',
      'Confirm': '확인',
      'Select Pilot': '파일럿 선택',
      'Select Flight Controls': '비행 조작 선택',
      'Choose how you want to fly. You can switch anytime in the Pause Menu.': '조작 방식을 선택하세요. 일시정지 메뉴에서 언제든 변경할 수 있습니다.',
      'Keyboard & Mouse': '키보드 & 마우스',
      'WASD cyclic, Shift/Ctrl collective & mouse free-look': 'WASD 조종, Shift/Ctrl 출력, 마우스 자유 시점',
      'Xbox Controller': 'Xbox 컨트롤러',
      'Plug in Xbox / USB controller & configure bindings': 'Xbox / USB 컨트롤러 연결 및 키 설정',
      'Connect Controller': '컨트롤러 연결',
      'Select Flight Mode': '비행 모드 선택',
      'Acro Mode': '아크로 모드',
      'Arcade Mode': '아케이드 모드',
      'Kid Mode': '키즈 모드',
      'Full manual cyclic, yaw & collective helicopter control for maximum agility and realism.': '최고의 기동성과 사실감을 위한 완전 수동 헬기 조종.',
      'Manual collective & yaw with aggressive instant self-leveling when sticks are released (max 35° bank).': '스틱을 놓으면 즉시 수평을 잡는 안정화 지원 조종 (최대 35°).',
      'Auto-hover, gentle directional steering, and one-button takeoff & land.': '자동 호버링, 부드러운 방향 조종, 원버튼 이착륙.',
      'START SHIFT': '근무 시작',
      'EQUIPPED': '장착됨',
      'EQUIP': '장착',
      'OWNED': '보유 중',
      'LOCKED': '잠김',
      'SPEED': '속도',
      'LOAD CAPACITY': '적재량',
      'HANDLING': '조종성',
      'LIVERIES': '도색',
      'PAUSED': '일시정지',
      'Resume': '계속하기',
      'Options': '설정',
      'Restart Shift': '근무 재시작',
      'Return to Hangar': '격납고로 돌아가기',
      'Return to Main Menu': '메인 메뉴로',
      'Main Menu': '메인 메뉴',
      'End Shift Early': '근무 조기 종료',
      'Instant Replay': '즉시 리플레이',
      'Audio': '오디오',
      'Controls': '조작',
      'Display': '화면',
      'Master Volume': '전체 볼륨',
      'Music Volume': '음악 볼륨',
      'SFX Volume': '효과음 볼륨',
      'Radio Dialogue': '무전 음성',
      'Flight Mode': '비행 모드',
      'Control Scheme': '조작 방식',
      'Invert Camera Y': '카메라 Y축 반전',
      'Flight Assists': '비행 보조',
      'HOST ROOM': '방 만들기',
      'JOIN ROOM': '방 참가',
      'BROWSE ROOMS': '방 목록 보기',
      'PUBLIC ROOM': '공개 방',
      'START MATCH': '매치 시작',
      'BACK TO HANGAR': '격납고로',
      'WORK OVERTIME': '야근하기',
      'COLLECT PAYCHECK': '급여 수령',
      'SHIFT COMPLETE': '근무 완료',
      'RESTART': '재시작',
      'Language': '언어'
    },
    zh: {
      'PLAY': '开始游戏',
      'Loading...': '加载中...',
      'MULTIPLAYER (CO-OP)': '多人联机 (合作)',
      'OPTIONS': '设置',
      'Music': '音乐',
      'Credits': '制作人员',
      'Close': '关闭',
      'Back': '返回',
      '← Back': '← 返回',
      'Done': '完成',
      'Cancel': '取消',
      'Confirm': '确认',
      'Select Pilot': '选择飞行员',
      'Select Flight Controls': '选择飞行操控',
      'Choose how you want to fly. You can switch anytime in the Pause Menu.': '选择你的操作方式，可随时在暂停菜单中切换。',
      'Keyboard & Mouse': '键盘与鼠标',
      'WASD cyclic, Shift/Ctrl collective & mouse free-look': 'WASD方向，Shift/Ctrl总距，鼠标自由视角',
      'Xbox Controller': 'Xbox 手柄',
      'Plug in Xbox / USB controller & configure bindings': '连接 Xbox / USB 手柄并配置按键',
      'Connect Controller': '连接手柄',
      'Select Flight Mode': '选择飞行模式',
      'Acro Mode': '特技模式',
      'Arcade Mode': '街机模式',
      'Kid Mode': '儿童模式',
      'Full manual cyclic, yaw & collective helicopter control for maximum agility and realism.': '全手动直升机操控，带来极致的灵活度与真实感。',
      'Manual collective & yaw with aggressive instant self-leveling when sticks are released (max 35° bank).': '手动总距与偏航，松开摇杆即时自动水平稳定（最大倾角35°）。',
      'Auto-hover, gentle directional steering, and one-button takeoff & land.': '自动悬停、轻松转向以及一键起飞与降落。',
      'START SHIFT': '开始班次',
      'EQUIPPED': '已装备',
      'EQUIP': '装备',
      'OWNED': '已拥有',
      'LOCKED': '未解锁',
      'SPEED': '速度',
      'LOAD CAPACITY': '载重能力',
      'HANDLING': '操控性',
      'LIVERIES': '涂装',
      'PAUSED': '已暂停',
      'Resume': '继续游戏',
      'Options': '设置',
      'Restart Shift': '重新开始',
      'Return to Hangar': '返回机库',
      'Return to Main Menu': '返回主菜单',
      'Main Menu': '主菜单',
      'End Shift Early': '提前结束班次',
      'Instant Replay': '即时回放',
      'Audio': '音频',
      'Controls': '控制',
      'Display': '显示',
      'Master Volume': '主音量',
      'Music Volume': '音乐音量',
      'SFX Volume': '音效音量',
      'Radio Dialogue': '无线电语音',
      'Flight Mode': '飞行模式',
      'Control Scheme': '操控方案',
      'Invert Camera Y': '反转视角Y轴',
      'Flight Assists': '飞行辅助',
      'HOST ROOM': '创建房间',
      'JOIN ROOM': '加入房间',
      'BROWSE ROOMS': '浏览房间',
      'PUBLIC ROOM': '公开房间',
      'START MATCH': '开始比赛',
      'BACK TO HANGAR': '返回机库',
      'WORK OVERTIME': '加班作业',
      'COLLECT PAYCHECK': '领取薪水',
      'SHIFT COMPLETE': '班次完成',
      'RESTART': '重新开始',
      'Language': '语言'
    }
  };

  // Case-insensitive lookup tables built once per language
  const LOWER_DICT = {};
  for (const code of Object.keys(DICT)) {
    const map = Object.create(null);
    for (const [k, v] of Object.entries(DICT[code])) {
      map[k.toLowerCase()] = v;
    }
    LOWER_DICT[code] = map;
  }

  // Dynamic prefix patterns (e.g. "SELECT PILOT – PILOT 1" or "🔊 Music")
  const PREFIX_PATTERNS = [
    { re: /^(\s*(?:[\u{1F300}-\u{1FAFF}\u2600-\u27BF]\s*)?)Select Pilot(\s*[–—-]\s*.*)$/iu, key: 'Select Pilot' },
    { re: /^(\s*(?:[\u{1F300}-\u{1FAFF}\u2600-\u27BF]\s*)?)Music(\s*:?\s*(?:ON|OFF)?\s*)$/iu, key: 'Music' },
    { re: /^(\s*(?:[\u{1F300}-\u{1FAFF}\u2600-\u27BF]\s*)?)Credits(\s*)$/iu, key: 'Credits' }
  ];

  function detectSystemLanguage() {
    try {
      const saved = localStorage.getItem('hh_lang');
      if (saved && SUPPORTED.has(saved)) return saved;
    } catch (_) {}
    const list = [];
    if (Array.isArray(navigator.languages)) list.push(...navigator.languages);
    if (navigator.language) list.push(navigator.language);
    if (navigator.userLanguage) list.push(navigator.userLanguage);
    for (const raw of list) {
      if (!raw || typeof raw !== 'string') continue;
      const base = raw.toLowerCase().split(/[-_]/)[0];
      if (SUPPORTED.has(base)) return base;
    }
    return 'en';
  }

  let currentLang = detectSystemLanguage();
  const origNodeText = new WeakMap();
  const translatedTo = new WeakMap();
  let observer = null;
  let applyTimer = null;

  function translateString(enText, lang) {
    if (!enText || lang === 'en') return enText;
    const trimmed = enText.trim();
    if (!trimmed) return enText;
    const dict = DICT[lang];
    const ldict = LOWER_DICT[lang];
    if (!dict || !ldict) return enText;

    const lead = enText.match(/^\s*/)[0];
    const trail = enText.match(/\s*$/)[0];

    if (dict[trimmed]) return lead + dict[trimmed] + trail;
    const low = trimmed.toLowerCase();
    if (ldict[low]) return lead + ldict[low] + trail;

    for (let i = 0; i < PREFIX_PATTERNS.length; i++) {
      const p = PREFIX_PATTERNS[i];
      const m = trimmed.match(p.re);
      if (m && dict[p.key]) {
        return lead + (m[1] || '') + dict[p.key] + (m[2] || '') + trail;
      }
    }
    return enText;
  }

  function shouldSkipElement(el) {
    if (!el || el.nodeType !== 1) return true;
    const tag = el.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'CANVAS' || tag === 'SVG' || tag === 'TEXTAREA' || tag === 'INPUT') {
      return true;
    }
    if (el.closest && el.closest('#title-lang-wrap')) return true;
    return false;
  }

  function applyTranslations(root) {
    const target = root || document.body;
    if (!target) return;
    if (observer) observer.disconnect();
    try {
      const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT, null);
      let node;
      while ((node = walker.nextNode())) {
        const parent = node.parentElement;
        if (!parent || shouldSkipElement(parent)) continue;
        const curVal = node.nodeValue;
        if (!curVal || !curVal.trim()) continue;

        // If JS dynamically changed the text to a new English string, refresh our original English cache
        if (!origNodeText.has(node) || (translatedTo.has(node) && translatedTo.get(node) !== curVal)) {
          origNodeText.set(node, curVal);
        }
        const enSrc = origNodeText.get(node);
        const nextVal = translateString(enSrc, currentLang);
        if (nextVal !== curVal) {
          node.nodeValue = nextVal;
        }
        translatedTo.set(node, nextVal);
      }
      document.documentElement.lang = currentLang;
    } finally {
      startObserver();
    }
  }

  function scheduleApply() {
    if (applyTimer) return;
    applyTimer = setTimeout(() => {
      applyTimer = null;
      applyTranslations(document.body);
    }, 60);
  }

  function startObserver() {
    if (!document.body || typeof MutationObserver === 'undefined') return;
    if (!observer) {
      observer = new MutationObserver((muts) => {
        if (currentLang === 'en') return;
        for (let i = 0; i < muts.length; i++) {
          if (muts[i].type === 'childList' || muts[i].type === 'characterData') {
            scheduleApply();
            break;
          }
        }
      });
    }
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  function updateSelectorUi() {
    const btn = document.getElementById('btn-title-lang');
    const menu = document.getElementById('title-lang-menu');
    const info = LANGS.find((l) => l.code === currentLang) || LANGS[0];
    if (btn) {
      btn.textContent = `🌐 ${info.label} ▾`;
    }
    if (menu) {
      menu.querySelectorAll('.lang-opt-btn').forEach((b) => {
        b.classList.toggle('active', b.getAttribute('data-lang') === currentLang);
      });
    }
  }

  function setLanguage(code, persist = true) {
    if (!SUPPORTED.has(code)) code = 'en';
    currentLang = code;
    if (persist) {
      try { localStorage.setItem('hh_lang', code); } catch (_) {}
    }
    updateSelectorUi();
    applyTranslations(document.body);
  }

  function initUi() {
    const btn = document.getElementById('btn-title-lang');
    const menu = document.getElementById('title-lang-menu');
    if (menu && menu.children.length === 0) {
      LANGS.forEach((l) => {
        const opt = document.createElement('button');
        opt.type = 'button';
        opt.className = 'lang-opt-btn';
        opt.setAttribute('data-lang', l.code);
        opt.textContent = l.label;
        opt.addEventListener('click', (e) => {
          e.stopPropagation();
          setLanguage(l.code, true);
          menu.classList.add('hidden');
        });
        menu.appendChild(opt);
      });
    }
    if (btn && menu) {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        menu.classList.toggle('hidden');
      });
      document.addEventListener('click', (e) => {
        if (!menu.classList.contains('hidden') && !e.target.closest('#title-lang-wrap')) {
          menu.classList.add('hidden');
        }
      });
    }
    updateSelectorUi();
    startObserver();
    if (currentLang !== 'en') {
      applyTranslations(document.body);
    }
  }

  window.HH_I18N = {
    LANGS,
    getLanguage: () => currentLang,
    setLanguage,
    detectSystemLanguage,
    t: (str) => translateString(str, currentLang),
    apply: () => applyTranslations(document.body)
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initUi);
  } else {
    initUi();
  }
})();

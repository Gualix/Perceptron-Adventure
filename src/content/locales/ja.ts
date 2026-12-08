import type { TranslationCatalog } from '../../core/i18n';

export const jaCatalog = {
  brand: {
    title: 'PERCEPTRON',
    subtitle: '七つの領域の年代記',
    archipelago: '合成群島',
  },
  common: {
    backToMenu: 'メニューに戻る',
    returnToSplash: 'タイトル画面へ',
    languageLabel: '言語',
    languageAria: '表示言語を選択',
    provisionalMarker: 'プロトタイプ E05 · デモセーブと管理モック',
    pendingLabel: '未実装',
    demoDataLabel: '架空のサンプルデータ',
    close: '閉じる',
    reset: '初期化',
    enabled: 'オン',
    disabled: 'オフ',
    stageTag: 'ステージ {{stage}}',
  },
  prototype: {
    originVillage: 'そよ風の村（アルデア・ブリサ）',
    protagonistRole: 'そよ風の村の探索者 · 18歳',
  },
  splash: {
    premise:
      '三十年前、ノイズの嵐が合成群島の島々を分断した。古いネットワークは人々をつなぐ力を失い、七体のプライマリーは散り散りになった。そよ風の村で、一人の若き探索者が世界のつながりを取り戻し、父の遠征の真実へ導く信号を発見する。冒険は答えではなく、一つの問いから始まる。',
    enterCta: 'メニューへ進む',
    keyboardHint: 'Enter または Space でメインメニューへ進む',
    scopeNote: '操作可能な視覚プロトタイプ · 必要時生成の100%プロシージャル3D',
  },
  menu: {
    premiseShort:
      'ノイズの嵐から三十年、そよ風の村で未知の信号が目覚める。七体のプライマリーを集め、父ダリオの遠征の謎を解き明かそう。',
    navAria: 'PERCEPTRON メインメニュー',
    actions: {
      newAdventure: '新しい冒険',
      continue: 'つづきから',
      settings: '設定',
      credits: 'クレジット',
    },
    descriptions: {
      newAdventure: '導入物語の視聴と{{playerName}}のカスタマイズ',
      continue: 'ローカルデモ用スロットの読込・保存・削除（IndexedDB）',
      settings: '言語、アクセシビリティ、モーション軽減、パレット切替',
      credits: '物語設定、アートディレクション、E05範囲および技術情報',
    },
    mockLinks: {
      techDemo3d: 'そよ風の村 3Dジオラマ',
      accountMock: 'アカウント（DEMOモック）',
      adminMock: '管理パネル（モック）',
    },
    keyboardHint: '↑↓ または Tab で移動 · Enter で決定 · Esc で戻る',
  },
  newAdventure: {
    heading: '新しい冒険',
    subheading: 'ステージ E05 · 導入、アバター、ローカルデモセーブ',
    protagonistHeading: '設定済みの主人公',
    protagonistBio:
      '現在の探索者：{{playerName}}。父ダリオの記録帳と航海計器を携え、緑の窓の家から旅立つ。',
    customizationNotice:
      '名前とモジュラー外見はいつでも変更でき、能力値への影響はありません。',
    profileSavedTag: 'プロフィールはこのブラウザにローカル保存済み',
    profileDefaultTag: '初期プロフィール（未確定）',
    startIntroCta: '導入を開始する',
    replayIntroCta: '導入をもう一度見る',
    customizeCta: '主人公をカスタマイズ',
    demoSavesCta: 'デモセーブを管理',
    chapterPreviewHeading: '予定されている開始地点',
    chapterPreviewTitle: '第1部 · 目覚め — そよ風の村',
    chapterPreviewBody:
      'ある朝、風の丘の合成風車が停止し、古い通信端末がクリスタル小道からの橙色の信号を発し始める。',
    pendingHeading: '後続ステージで実装予定のモジュール',
    pendingSummary:
      'このプロトタイプでは実アカウント、パスワード認証、3D読み込みを模倣しません。以下は後続ステージの対象です：',
    startBlockedNote:
      '3Dのそよ風の村への出発は、3D技術検証（E08）および村シーン実装（E18）完了後に解放されます。',
  },
  intro: {
    heading: 'プロローグ · 島々が歌うのをやめた日',
    stepCounter: 'シーン {{current}} / {{total}}',
    skipCta: '導入をスキップ',
    previousCta: '前へ',
    nextCta: '次へ',
    finishCta: '主人公クリエイターへ進む',
    autoPlayOn: '自動進行：オン',
    autoPlayOff: '自動進行：一時停止',
    keyboardHint: '← → でシーン切替 · Space で一時停止 · Esc で戻る',
    segments: {
      archipelago: {
        title: '1. 雲の上の世界',
        subtitle:
          '幾世紀にもわたり、合成群島の人々は空に浮かぶ緑の丘に暮らし、自然の知恵と技術を調和させてきた。',
        caption: '発見の時代 · エネルギー鉱石に支えられた浮遊島',
      },
      sevenDomains: {
        title: '2. 七つの領域の盟約',
        subtitle:
          '一つの知識だけでは不十分だと悟った研究者たちは、七体のプライマリー（ニンボ、ピクセル、ノード、プリズマ、クロノ、ベクター、ルモ）と調停者 NEXO を築いた。',
        caption:
          '収束の時代 · エララ・ルーメン、アステル・ヴァレンとルート・ネットワーク',
      },
      stormOfNoise: {
        title: '3. ノイズの嵐',
        subtitle:
          '三十年前、急ぎすぎた判断が均衡を崩した。ルート・ネットワークは分断され、施設は沈黙し、七体のプライマリーは群島各地へと散らばった。',
        caption: '0年 · 途絶えた航路と分離されたプライマリー核',
      },
      darioExpedition: {
        title: '4. 緑の窓の家',
        subtitle:
          '三年前、そよ風の村の地図製作者ダリオは NEXO の手がかりを追って旅立ち、帰らなかった。最後の通信には短い言葉と不完全な座標だけが残された。',
        caption: '27年 · 父の記録帳と航海コンパス',
      },
      firstSignal: {
        title: '5. 最初の信号',
        subtitle:
          '今朝、風の丘の風車が止まった。広場の古い端末がクリスタル小道に向けて橙色の光を放つ。冒険は答えではなく、問いから始まる。',
        caption: '30年 · そよ風の村での目覚め',
      },
    },
  },
  creator: {
    heading: '主人公クリエイター',
    subheading: 'Unicode 名前入力と100%プロシージャル3Dモジュラー外見',
    previewNote:
      '必要時読み込みの100%プロシージャル3Dスタジオ（Three.js ローポリ）。すべての選択は見た目のみで能力差はありません。',
    viewAngles: {
      front: '正面',
      threeQuarter: '斜め',
      back: '背面',
    },
    zoomLabel: 'ズーム',
    nameLabel: '探索者の名前',
    nameHint:
      '2〜20文字の Unicode に対応（es, en, pt-BR, ja, hi）。HTMLタグやメールアドレスは使用不可。',
    graphemeCount: '{{count}} / {{max}} 文字',
    useCanonicalName: 'Mito にする',
    randomizeCta: 'ランダム',
    resetMitoCta: 'Mito に戻す',
    confirmCta: '確定してローカル保存',
    replayIntroCta: '導入をもう一度見る',
    confirmedBanner:
      '{{playerName}} のプロフィールをローカル保存しました。再読み込み後も保持されます（3D本編は E18 予定）。',
    tabs: {
      faceHair: '顔・髪',
      clothing: '服装',
      gear: '装備',
      finish: '質感',
    },
    poses: {
      idle: '待機',
      walk: '歩行',
      run: '走行',
    },
    sections: {
      hairstyle: '髪型',
      hairColor: '髪色',
      eyebrowStyle: '眉の形',
      facialFeature: '顔の特徴',
      eyeColor: '瞳の色',
      skinTone: '肌の色',
      outfit: '服装',
      pantsColor: 'ボトムス',
      backGear: '背面装備',
      materialFinish: '素材仕上げ',
      footwear: '靴',
      accessory: 'アクセサリー',
    },
    validation: {
      empty: '確定する前に探索者の名前を入力してください。',
      tooShort: '名前は {{min}} 文字以上で入力してください。',
      tooLong: '名前は {{max}} 文字以内で入力してください。',
      forbiddenCharacters: '制御文字や <, >, {, }, [, ] などの予約記号は使用できません。',
      personalInfo: 'メールアドレスやURLをキャラクター名として使用しないでください。',
    },
    options: {
      hairstyles: {
        mitoSpiky: 'ブリーズ定番',
        shortCurly: 'ショートカール',
        wavyShoulder: 'ミディアムウェーブ',
        braidedCrown: '旅人の編み込み',
        croppedFade: 'ベリーショート',
        highPonytail: 'ハイポニーテール',
        sidePartBob: 'サイドパートボブ',
        twinBuns: 'ツインお団子',
      },
      hairColors: {
        jetBlack: '漆黒',
        warmChestnut: '栗色',
        copperRust: '赤銅',
        sunlitGold: '金色',
        silverMist: '銀霧',
        deepIndigo: '深藍',
        forestTeal: 'ブリーズ青緑',
        roseAuburn: 'ローズブラウン',
      },
      eyebrows: {
        classic: '標準',
        determined: 'きりっと',
        arched: 'アーチ',
        thick: 'しっかり',
      },
      facialFeatures: {
        none: 'なし',
        freckles: 'そばかす',
        bandaid: '絆創膏',
        rosyCheeks: 'チーク',
        windMark: '風の紋様',
        shortBeard: 'ショート髭',
      },
      eyeColors: {
        breezeGreen: 'そよ風グリーン',
        warmAmber: '琥珀',
        skyBlue: '空色',
        hazelEarth: 'ヘーゼル',
        violetPrism: 'バイオレット',
        obsidianSpark: '黒曜',
      },
      skinTones: {
        porcelain: 'クールライト',
        warmPeach: 'ウォームライト',
        goldenOlive: 'オリーブ',
        caramelTan: 'キャラメル',
        richUmber: 'アンバー',
        deepEspresso: 'ディープブラウン',
      },
      outfits: {
        breezeJacket: 'そよ風の村ジャケット',
        cartographerTunic: '地図製作者チュニック',
        workshopOveralls: 'ワークショップ作業服',
        hillsPoncho: '風の丘ポンチョ',
        skyVest: '飛行ベスト',
        guardianCoat: '守護者コート',
      },
      pantsColors: {
        slateDenim: 'スレート',
        earthKhaki: 'カーキ',
        forestMoss: 'モスグリーン',
        charcoalInk: 'チャコール',
        indigoWeave: 'インディゴ',
      },
      backGear: {
        none: 'なし',
        explorerPack: '探索バックパック',
        travelCape: '旅人のマント',
        crystalSatchel: '結晶サッチェル',
        windGliderPack: '折りたたみ翼',
      },
      footwear: {
        trailBoots: 'トレッキングブーツ',
        windSneakers: 'ブリーズスニーカー',
        workshopGreaves: '工房ブーツ',
        rangerMoccasins: 'レンジャーブーツ',
      },
      accessories: {
        none: 'なし',
        windGoggles: '防風ゴーグル',
        darioCompass: 'ダリオのコンパス',
        greenScarf: '緑のスカーフ',
        scholarGlasses: '読書メガネ',
        explorerHat: '探索者ハット',
        headband: '風のヘアバンド',
      },
      materials: {
        matteCloth: 'マット布地',
        wovenCanvas: '織りキャンバス',
        craftLeather: '職人レザー',
        polishedTrim: '磨き装飾',
      },
    },
    studio3d: {
      modeLabel3d: 'プロシージャル3Dスタジオ',
      canvasAria: '{{playerName}} の3Dインタラクティブプレビュー',
      dragHint: '360° 回転',
      loading: 'Mito の3Dスタジオを必要時読み込み中…',
    },
  },
  continueScreen: {
    heading: 'つづきから · デモセーブ',
    subheading: 'ローカルのデモ用3スロット（IndexedDB · オフライン）',
    pendingNotice:
      'デモモード：これらのスロットは仮のサンプルデータとしてこのブラウザ内（IndexedDB、失敗時は互換領域）に保存されます。Linode同期と競合解決はステージ E11 で実装します。',
    slotTitle: 'スロット {{slot}}',
    occupiedStatus: 'デモ保存済み',
    emptyStatus: '空き',
    activeSlotTag: '現在のデモセッションに読込済み',
    syncLocalOnly: 'ローカルのみ · DEMO',
    revisionLabel: 'rev. {{rev}}',
    demoChapter: '第1章 · そよ風の村（サンプル）',
    companionsLabel: '同行エージェント：{{count}} / 3',
    playtimeLabel: 'サンプル時間：{{minutes}} 分',
    emptyDetail: '空きスロットです。現在の {{playerName}} のプロフィールを保存できます。',
    loadingNotice: 'ローカルのデモセーブを読み込んでいます...',
    storageIndexedDb: 'ローカル保存先：IndexedDB 有効（この端末のみ）',
    storageFallback: 'ローカル保存先：互換フォールバック（IndexedDB 利用不可）',
    loadCta: '読み込む',
    saveHereCta: '現在のプロフィールを保存',
    overwriteCta: '上書き保存',
    deleteCta: '削除',
    confirmDeletePrompt:
      'デモスロット {{slot}} を削除しますか？ローカルのテストデータのみ消去されます。',
    confirmDeleteCta: '削除を確定',
    confirmOverwritePrompt:
      'スロット {{slot}} を {{playerName}} の現在プロフィールで上書きしますか？',
    confirmOverwriteCta: '上書きを確定',
    cancelCta: 'キャンセル',
    resetSeedsCta: 'サンプル初期状態に戻す',
    confirmResetPrompt: '3つのスロットを初期サンプル状態に戻しますか？',
    confirmResetCta: 'サンプルを復元',
    loadedFeedback:
      'デモスロット {{slot}} を読み込みました：探索者 {{playerName}} が反映されています。',
    savedFeedback:
      '{{playerName}} のプロフィールをデモスロット {{slot}} にローカル保存しました。',
    deletedFeedback: 'デモスロット {{slot}} をローカルから削除しました。',
    resetFeedback: 'デモ用スロットを初期サンプル状態に復元しました。',
    openAdventureCta: '新しい冒険へ',
  },
  accountMock: {
    heading: 'アカウント画面 · DEMOモック',
    subheading: 'UX導線プレビュー（実認証・パスワード保存なし）',
    demoBanner:
      '非認証デモモック：この画面はアカウント作成、パスワード保存、実セッション発行を行いません。独自サーバーでの安全認証はステージ E10 で実装されます。',
    tabs: {
      login: 'ログイン',
      register: '新規登録',
      recovery: 'アカウント復旧',
    },
    handleLabel: 'アカウント名（架空サンプル）',
    handlePlaceholder: '例：breeze_explorer',
    emailLabel: '復旧用メール（モック専用）',
    emailPlaceholder: 'demo@example.invalid',
    passwordNotice:
      '実認証情報の収集を避けるため、P0プロトタイプではパスワード入力欄を意図的に省略しています。',
    submitLoginCta: 'デモログイン導線を確認',
    submitRegisterCta: 'デモ登録導線を確認',
    submitRecoveryCta: '復旧導線を確認',
    validationError:
      '空白やパスワードを含まない3文字以上の架空アカウント名を入力してください。',
    demoResultLogin:
      '架空アカウント「{{handle}}」の導線確認が完了しました。実セッションやCookieは発行されません。',
    demoResultRegister:
      '「{{handle}}」の登録導線を確認しました。E10でサーバー検証と安全なハッシュ化を導入します。',
    demoResultRecovery:
      '復旧導線を確認しました。E10では認可済みメール送信基盤から使い捨てリンクを発行します。',
  },
  adminMock: {
    heading: '管理ダッシュボード · DEMOモック',
    subheading: '合成集計指標 · 3Dエンジン不使用 · 個人情報なし',
    demoBanner:
      'デモモード · 100%合成データ：数値は実ユーザーではなくローカル保存データとも混在しません。RBACとMFAを備えた本番管理画面はステージ E13 で実装します。',
    breadcrumb: 'PERCEPTRON 管理 (DEMO) / 合成メトリクス',
    lastUpdatedLabel: '最終合成スナップショット：{{timestamp}}',
    exportCsvCta: 'CSVレポート出力 (DEMO)',
    exportSuccess:
      '合成集計CSVレポートをダウンロードしました（DEMO_SYNTHETIC_DATA 明記）。',
    roleSection: 'ロール切替（RBACプレビュー）',
    roles: {
      analyst: 'アナリスト（集計のみ）',
      support: '限定サポート',
      editor: 'カタログ編集者',
      admin: '管理者（モック）',
    },
    rolePermissions: {
      analyst: '個人識別子を含まない集計指標の閲覧およびレポート出力のみ。',
      support:
        '仮名化された技術イベントの参照のみ。認証情報閲覧や進行データの直接変更は不可。',
      editor: '5地域の進行状況および7体のプライマリーの利用傾向を確認。',
      admin: '監査モックの統合ビュー。本番ではサーバー側MFAが必須です（E10/E13）。',
    },
    filters: {
      rangeLabel: '期間',
      localeLabel: '言語',
      versionLabel: 'バージョン',
      allLocales: 'すべて',
      allVersions: 'すべて',
      range7d: '7日間',
      range30d: '30日間',
      range90d: '90日間',
    },
    originServer: 'サーバー検証済み（模擬）',
    originClient: 'クライアント報告（模擬）',
    kpis: {
      registered: '登録プレイヤー（デモ）',
      active: 'アクティブ（期間内1回以上）',
      saves: '保存データ数（デモ）',
      avgSession: '平均セッション時間',
      introRate: '導入完了率',
      errorRate: 'クライアントエラー率',
      minutesUnit: '分',
    },
    sections: {
      territoriesTitle: '地域別の合成進行状況',
      territoriesNote: '正史の5地域（全42章）に分布する架空のサンプル指標です。',
      agentsTitle: '七体のプライマリー利用と形態分布',
      agentsNote:
        '正史の7体のみ（コア / スペシャリスト / マスター）およびワークショップ利用数。',
      eventsTitle: '最近の合成イベント一覧',
      eventsNote: '仮名IDのみ表示。パスワード、キー入力、実アバター名は記録しません。',
      emptyEvents: '選択中の言語・バージョン条件に一致する合成イベントはありません。',
    },
    table: {
      agent: 'エージェント',
      domain: '領域',
      usage: '使用率',
      avgLevel: '平均Lv',
      forms: 'コア / 専門 / 達人',
      workshop: 'Workshop',
      eventType: 'イベント',
      origin: '種別',
      pseudoId: '仮名ID',
      localeVersion: '言語 / 版',
      timestamp: 'UTC日時',
    },
    territories: {
      breeze: 'そよ風の領域',
      central: '中央の大地',
      celestial: '天穹山脈',
      threshold: '境界の大地',
      silence: '静寂の大地',
    },
    domains: {
      information: '情報',
      perception: '知覚',
      action: '行動',
      memory: '記憶',
      compute: 'エネルギー・計算',
      reasoning: '推論',
      learning: '学習',
    },
    events: {
      sessionStarted: '合成セッション開始を記録',
      introCompleted: '導入物語を完了',
      characterCreated: 'モジュラー主人公を検証・作成',
      saveSynced: 'セーブスナップショットを同期（デモ）',
      encounterCompleted: 'エコーとの遭遇を解決',
      minigameCompleted: '同期ミニゲームを完了',
      trainingCompleted: 'ワークショップ訓練を完了',
      clientError: '復旧可能なクライアント技術警告',
    },
  },
  settings: {
    heading: '設定',
    subheading: 'プロトタイプのローカル設定とアクセシビリティ',
    languageSection: '表示言語',
    languageHelp:
      '5言語の外部カタログと、日本語・デーヴァナーガリー文字のオンデマンドフォント読込を備えています。',
    accessibilitySection: 'アクセシビリティと視認性',
    reducedMotionLabel: 'モーションを減らす',
    reducedMotionDesc: '背景の風車の回転、雲の流れ、浮遊パーティクルの動きを停止します。',
    highContrastLabel: 'ハイコントラスト',
    highContrastDesc:
      'ゴールドの縁取り、ガラスパネル、文字コントラストを強調して視認性を高めます。',
    textScaleLabel: '文字サイズ',
    textScaleNormal: '標準',
    textScaleLarge: '大',
    themeSection: 'インターフェースモード（ニューモーフィズム）',
    themeDesc:
      'すべてのパネル・ボタン・フォームおよびプロシージャル背景をダーク／ライトのニューモーフィック表示に切り替えます。',
    themes: {
      dark: 'ダーク',
      light: 'ライト',
    },
    paletteSection: 'ジオラマ配色プレビュー（アート指針）',
    paletteDesc:
      'アートガイドに定義された3種類のハイディテール・ローポリ配色をプロシージャル背景で確認できます。',
    palettes: {
      adventure: '冒険',
      dusk: '黄昏',
      frost: '氷雪',
    },
    audioSection: 'オーディオ（暫定設定）',
    audioPendingNote:
      '音声エンジンと楽曲は未実装です。スライダーは再生を模倣せずローカル設定のみ保存します。',
    masterVolume: '全体音量',
    musicVolume: '音楽',
    sfxVolume: '効果音',
    privacySection: 'プライバシーとテレメトリ（任意）',
    telemetryConsentLabel: '仮名化された技術テレメトリを共有する',
    telemetryConsentDesc:
      '初期設定ではオフです。アカウントにサインインしている場合のみ、集計された進行状況と技術エラー数を送信します。',
    telemetryConsentNote:
      'パスワード、メールアドレス、キャラクター名、キー入力、位置情報は一切収集しません。',
    resetDefaults: '初期値に戻す',
    savedNotice: '設定はこのブラウザにローカル保存されました。',
  },
  credits: {
    heading: 'クレジットと範囲',
    subheading: 'PERCEPTRON · 七つの領域の年代記',
    projectSection: 'プロジェクト概要',
    projectBody:
      '探索と合成パートナーの協調を描く一人用3DブラウザRPG。知識は目的地ではなく、道そのものである。',
    canonSection: '正史およびアート資料',
    canonItems: {
      narrative:
        '物語正史：PerceptronAdventure.pdf（全42章、5地域、7体のプライマリー）。',
      art: 'アート指針：高密度ローポリ（面分割ジオメトリ、木・石・羊皮紙のUI）。',
      plan: '計画と規則：PLAN_MAESTRO_PERCEPTRON.md、AGENTS.md、ADR-001（軽量フォントと pnpm）。',
    },
    prototypeSection: '現在の範囲（E02–E05 · P0プロトタイプ完了）',
    prototypeBody:
      '表紙、メニュー、5言語、導入、主人公クリエイター、IndexedDBによるローカルデモセーブ、およびアカウント・管理パネルの合成モック。表紙・管理画面での3D読込やAPIキーは不使用で、E06監査・出力の準備が整っています。',
    i18nSection: '多言語対応',
    i18nBody:
      'スペイン語を原典とし、英語・ポルトガル語（pt-BR）・日本語・ヒンディー語の整合性を自動テストで検証しています。',
  },
  pending: {
    authTitle: 'アカウントと安全な認証',
    authDetail: '独自バックエンドでの登録・ログイン・復旧・MFA（P0では未実装）。',
    syncTitle: 'リモート同期と競合解決',
    syncDetail: 'PostgreSQL/Linode 上のバージョン管理セーブと複数端末競合解決。',
    world3dTitle: 'そよ風の村 3Dシーン',
    world3dDetail:
      '必要時生成の100%プロシージャル Three.js 構成（ローポリ）。表紙や管理画面では非読み込み。',
  },
  diorama: {
    ariaLabel:
      '緑の丘、風車、色とりどりの家、ターコイズブルーの水を擁する浮遊島「そよ風の村」のローポリ風SVGイラスト',
  },
  techDemo3d: {
    heading: 'そよ風の村 · 3Dジオラマ',
    subheading: 'そよ風の村 ローポリ · 100%プロシージャル · InstancedMesh · LOD',
    canvasAria: '100%プロシージャル3Dによる「そよ風の村」ジオラマ画面',
    controlsAria: '3D品質設定、雰囲気、パフォーマンス計測パネル',
    showControls: 'パネルを表示',
    hideControls: 'パネルを隠す',
    loadingTitle: 'そよ風の村の3Dジオラマをプロシージャル生成中…',
    loadingBody:
      'タイトル画面を 2 MB 未満に保つため、WebGL 2 エンジン、島の地形、建物、ルート・ネットワークの結晶ビーコンは本画面でのみ生成します。',
    errorTitle: 'WebGL 2 を初期化できませんでした',
    errorFallback: 'ブラウザが Three.js の描画コンテキストを作成できませんでした。',
    contextLostNotice: 'WebGL コンテキストが失われました。復旧を待機しています…',
    qualityLabel: '描画品質',
    qualities: {
      low: '低',
      medium: '中',
      high: '高',
    },
    runBenchmarkCta: '3Dルート計測',
    benchmarkRunning: '計測中 {{pct}}%',
    resetCameraCta: 'カメラ初期化',
    metricsHeading: '実測エンジン指標',
    metricP95: 'p95 フレーム',
    metricDrawCalls: 'Draw calls',
    metricTriangles: '三角形数',
    metricInstances: 'GPU インスタンス',
    metricGpuResources: 'GPU Geo/Tex',
    metricMemory: 'JS メモリ',
    memoryUnavailable: 'ブラウザ非公開',
    softwareWebglNote:
      'ソフトウェアWebGL（SwiftShader/CPU）を検出：描画負荷を抑えるため動的シャドウを無効化しています。',
    benchmarkDoneTitle: '再現ルート計測が完了しました',
    benchmarkDoneStats:
      '平均 {{fps}} FPS · 中央値 {{median}} ms · p95 {{p95}} ms（{{samples}} サンプル）',
    cameraHint: 'ドラッグで回転 · ホイールでズーム · Esc でメニューへ戻る',
    solarCycleLabel: '太陽光サイクル',
    solarAuto: '自動',
    solarNoon: '晴天の正午',
    solarGoldenSunset: '黄金の夕暮れ',
    solarSliderAria: '晴天の正午から黄金の夕暮れまでの太陽位相',
  },
  adminReal: {
    breadcrumb: '本番管理コンソール · RBAC と監査ログ',
    liveBanner:
      '本番API接続中 · {{username}}（{{role}}）として TOTP MFA 検証済みで認証されています。',
    heading: '管理コンソール',
    subheading:
      'サーバー検証済みメトリクス、機密情報を除外したアカウント支援、正典コンテンツ台帳、および不変の監査ログ。',
    sessionLabel: '有効なスタッフセッション',
    mfaVerifiedBadge: 'TOTP MFA 検証済み',
    refreshCta: 'データを更新',
    exportCsvCta: 'CSV出力',
    exportJsonCta: 'JSON出力',
    exportSuccess: '{{format}} レポートを出力し監査ログに記録しました。',
    openAccountCta: 'アカウントとMFAへ',
    tabs: {
      metrics: 'メトリクス',
      accounts: 'アカウント',
      content: '正典コンテンツ',
      audit: '監査ログ',
    },
    gates: {
      loading: 'スタッフセッション・RBACロール・MFA状態を確認中…',
      unauthenticatedTitle: '認証が必要です',
      unauthenticatedBody:
        '管理コンソールへアクセスするには、アカウント画面から認可されたスタッフアカウントでログインしてください。',
      forbiddenTitle: 'RBACによりアクセス拒否',
      forbiddenBody:
        '現在のロールにはサーバー側の管理権限がありません。すべての /api/v1/admin/* はプレイヤーアカウントを拒否します。',
      mfaTitle: 'TOTP MFA が必須です',
      mfaBody:
        'メトリクス参照・アカウント操作・監査ログ閲覧の前に、アカウント画面で TOTP コードを有効化および検証してください。',
      networkTitle: '管理APIに接続できません',
      networkBody:
        '設定されたバックエンドサーバーへ到達できませんでした。Fastify API が稼働しているか確認してください。',
    },
    filters: {
      rangeLabel: '期間（UTC）',
      range7d: '7日間',
      range30d: '30日間',
      range90d: '90日間',
      rangeAll: '全期間',
      localeLabel: '言語',
      allLocales: 'すべての言語',
      versionLabel: 'ゲームバージョン',
      allVersions: 'すべてのバージョン',
      sourceLabel: 'イベント種別',
      allSources: 'すべての種別',
      sourceServer: 'サーバー検証済み',
      sourceClient: 'クライアント報告',
      searchPlaceholder: 'ユーザー名で検索…',
      allRoles: 'すべてのロール',
      actionLabel: '監査アクション',
      allActions: 'すべてのアクション',
    },
    kpis: {
      totalAccounts: '登録アカウント数',
      activeAccounts: '有効アカウント数',
      totalSaves: 'セーブデータ数',
      mfaStaff: 'MFA有効スタッフ',
      activePlayersPeriod: 'アクティブプレイヤー（期間）',
      serverEvents: 'サーバー検証イベント',
      clientEvents: 'クライアント報告イベント',
      clientErrors: 'クライアントエラー',
      activePlayerNote:
        'アクティブプレイヤー＝サーバー検証済み活動を持つ一意の仮名主体。',
    },
    sections: {
      dailyTitle: '日次テレメトリ集計',
      dailyNote:
        'PostgreSQLから直接集計。サーバー検証済みとクライアント報告イベントを厳格に分離しています。',
      territoriesTitle: '地域別進行状況',
      territoriesNote: '保存済みセーブデータの地域別分布。',
      agentsTitle: '7体のプライマリー利用状況',
      agentsNote: '編成中セーブ数と各プライマリー別イベント集計。',
      accountsTitle: 'アカウント支援と権限管理',
      accountsNote:
        'パスワード・復旧メール・MFA秘密鍵を除外した安全表示。すべての変更には監査理由が必要で有効セッションを失効します。',
      contentTitle: '正典レジストリ（7体のプライマリー）',
      contentNote:
        'canonical_agents から読み込んだ不変参照と、コンテンツバージョン・言語分布。',
      versionsTitle: 'セーブ内のコンテンツバージョン',
      localesTitle: 'プロフィールの言語分布',
      auditTitle: '管理監査ログ',
      auditNote: 'スタッフによる閲覧・出力・アカウント変更の時系列履歴。',
    },
    table: {
      date: 'UTC日付',
      locale: '言語',
      version: 'バージョン',
      activePlayers: 'アクティブ',
      savedGames: 'セーブ数',
      serverEvents: 'サーバー',
      clientEvents: 'クライアント',
      errors: 'エラー',
      region: '地域 / 領土',
      saves: 'セーブ数',
      accounts: 'アカウント',
      introDone: '導入完了',
      agent: 'プライマリー',
      domain: '領域',
      activeSaves: '編成中セーブ',
      recruited: '加入',
      evolved: '進化',
      workshop: '工房',
      username: 'ユーザー名',
      role: 'ロール',
      status: '状態',
      mfa: 'MFA',
      slots: 'スロット',
      actions: '操作',
      timestamp: 'UTC時刻',
      actor: '実行者',
      action: 'アクション',
      resource: '対象リソース',
      details: '詳細',
      contentVersion: 'コンテンツ版',
      profiles: 'プロフィール数',
    },
    status: {
      active: '有効',
      suspended: '停止中',
      mfaOn: '有効',
      mfaOff: '無効',
    },
    accountActions: {
      suspendCta: '停止',
      reactivateCta: '再開',
      changeRoleCta: 'ロール変更',
      reasonLabel: '監査理由（8文字以上）',
      reasonPlaceholder: '例：サポート確認または承認済み権限変更…',
      confirmCta: '操作を確定',
      cancelCta: 'キャンセル',
      selfProtected: '自身のアカウントは保護されています',
      supportPlayerOnly: 'サポートはプレイヤーのみ操作可能',
      updatedSuccess:
        'アカウント {{username}} を更新し監査記録を保存しました（{{revoked}} 件のセッション失効）。',
    },
    empty: {
      daily: '選択条件に一致する日次集計がありません。',
      territories: 'この条件に一致するセーブデータはまだありません。',
      accounts: '条件に一致するアカウントが見つかりませんでした。',
      audit: 'この条件の監査ログはありません。',
      versions: '登録済みバージョンはまだありません。',
    },
  },
  sceneManager: {
    zones: {
      aldea_brisa_casa: {
        name: 'ミトの家',
        subtitle: '屋内・緑の窓の家・ダリオの書斎机',
      },
      aldea_brisa_plaza: {
        name: 'ブリーズ村の広場',
        subtitle: '村・風の丘の風車とルートネットワーク灯台',
      },
      sendero_cristales: {
        name: 'クリスタルの小道',
        subtitle: '小道・吊り橋、共鳴クリスタル尖塔と信号の空き地',
      },
    },
    spawns: {
      mito_desk: 'ミトの机',
      from_plaza: '広場側の扉',
      plaza_beacon: 'ルートネットワーク灯台',
      from_casa: 'ミトの家の玄関先',
      from_sendero: 'ブリーズ村の北門',
      trailhead: '小道の入口',
      resonance_clearing: '共鳴の空き地',
    },
    zoneSectionLabel: 'プレイ可能ゾーン（遅延読込）',
    activeZoneBadge: '現在のゾーン',
    transitionsMetric: '切替回数',
    scopesMetric: '有効スコープ',
    loadTimeMetric: '読込時間',
    leakTestCta: 'リークなし検証',
    leakTestRunning: 'ゾーン巡回中…',
    leakTestPass:
      '{{transitions}}回切替後リークなし · ΔGeo {{deltaGeo}} · ΔTex {{deltaTex}} · スコープ {{scopes}}',
    leakTestFail: 'リーク検出: {{reasons}}',
    switchingZone: 'ゾーン切替およびGPUリソース解放中…',
  },
  interaction: {
    cameraFollowLabel: '三人称追従',
    cameraOrbitLabel: '自由カメラ',
    controlsMoveHint:
      'WASD / 矢印で移動 · Shiftで走る · Q/Rまたはドラッグで視点 · Eで調べる',
    interactKeyBadge: 'E',
    closeInspectCta: 'メモを閉じる',
    portalBadge: 'エリア移動',
    inspectBadge: '調査',
    positionLabel: '座標',
    saveSafePointCta: 'セーフポイント保存',
    savingSafePoint: '保存中…',
    safePointSaved:
      'セーフポイントを保存しました: {{zone}}（スロット {{slot}} · rev. {{rev}}）',
    safePointSaveError: 'セーフポイントを保存できませんでした。',
    enterWorldCta: 'ブリーズ村3Dへ入る',
    triggers: {
      exitToPlaza: {
        label: 'ブリーズ村の広場への扉',
        action: '広場へ出る',
      },
      enterCasa: {
        label: '緑の窓の家（ミトの家）',
        action: '家に入る',
      },
      goToSendero: {
        label: 'クリスタルの小道への道',
        action: '小道へ進む',
      },
      returnToPlaza: {
        label: 'ブリーズ村への帰り道',
        action: '広場へ戻る',
      },
      darioDesk: {
        label: 'ダリオの書斎机',
        action: '手帳を読む',
      },
      plazaBeacon: {
        label: 'ルートネットワーク灯台',
        action: '灯台を調べる',
      },
      relayArch: {
        label: '小道の共鳴アーチ',
        action: '碑文を読む',
      },
      isletLookout: {
        label: '東の小島の展望石',
        action: '地平線を見る',
      },
      windmillTerrace: {
        label: 'ブリーズ村の風車テラス',
        action: '風車を調べる',
      },
    },
    inspect: {
      darioDesk: {
        title: 'ダリオの手帳と地図',
        body: '整備記録と未完成のルートネットワーク図の間に、ブリーズ村の北にある座標が印されている。「クリスタルの小道」。真鍮のコンパスが風の丘の方向へわずかに震えている。',
      },
      plazaBeacon: {
        title: 'ブリーズ村の古い灯台',
        body: '削り出された鉱石の柱がルートネットワークの脈動を刻んでいる。信号は数日前から弱まっているものの、クリスタルの小道へ向かう微かな共鳴が残っている。',
      },
      relayArch: {
        title: '風の丘の中継アーチ',
        body: '二本の玄武岩の柱が共鳴の空き地を囲んでいる。石の溝には新しい大気帯電の痕跡があり、つい最近ここを何かが通り抜けたことがわかる。',
      },
      isletLookout: {
        title: '東の小島の風見石',
        body: '木の橋を渡った先にある静かな見晴らし台。合成群島の浮島が遠くに連なり、風の丘から一定の共鳴が風に乗って届いている。',
      },
      windmillTerrace: {
        title: '風の丘の合成風車',
        body: 'ブリーズ村北の高台に建つ木と石の風車。上昇気流を受けて広場と工房へ力を届けている。下の道標が公園の小道やクリスタルの小道への方角を示している。',
      },
    },
  },
  narrative: {
    ui: {
      npcBadge: '会話',
      dialogueContinue: '次へ',
      dialogueClose: '閉じる',
      dialogueHint: '1–3 選択 · Enter 続行 · Esc 閉じる',
      journalButton: '日誌 (J)',
      journalTitle: '任務日誌',
      journalActiveTab: '進行中',
      journalCompletedTab: '完了済み',
      journalEmptyActive: '現在進行中の任務はありません。',
      journalEmptyCompleted: 'まだ完了した任務はありません。',
      journalObjectivesHeading: '目標',
      journalRewardHeading: '記録報酬',
      journalTrackCta: 'HUDに固定',
      journalTrackedLabel: '追跡中',
      journalMainBadge: 'メイン',
      journalSideBadge: 'サブ',
      journalStatusActive: '進行中',
      journalStatusCompleted: '完了',
      trackerHeading: '現在の目標',
      trackerEmpty: 'ブリーズ村は穏やか · 自由に探索できます',
      questStartedToast: '新しい任務: {{title}}',
      questCompletedToast: '任務完了: {{title}}',
      objectiveCompletedToast: '目標達成: {{label}}',
      indicatorQuestObjective: '進行中の目標',
      indicatorQuestAvailable: '受注可能な任務',
      indicatorDialogue: '会話可能',
      portraitLoading: '3Dモデルを準備中…',
      portraitAria: '{{name}}のプロシージャル3Dモデル',
    },
    npcs: {
      alma: {
        name: 'アルマ',
        role: 'ミトの母 · ブリーズ村の職人',
        triggerLabel: 'アルマ',
        triggerAction: 'アルマと話す',
      },
      elara: {
        name: 'エララ',
        role: 'ルートネットワーク記録官',
        triggerLabel: 'エララ',
        triggerAction: 'エララと話す',
      },
    },
    dialogues: {
      almaBeforeDesk: {
        greet:
          'おはよう、{{playerName}}。夜明け前に風向きが変わって、広場の灯台の脈動も弱まっているわ。ダリオが机に残した手帳はもう見た？',
        choiceDesk: 'ダリオは出発前に何を書き残したの？',
        choiceDario: '信号が弱まったのは父さんと関係があるのかな？',
        deskHint:
          '奥の机で地図を確かめてきて。座標がわかったら、広場へ出る前にもう一度私に声をかけてね。',
        darioMemory:
          'お父さんは風の丘の中継器を誰よりも知っていたわ。手帳に印を残したのなら、きっと理由があるはずよ。',
      },
      almaAfterDesk: {
        notice:
          'やっぱりね、{{playerName}}。その座標はクリスタルの小道を示しているわ。向かう前に、広場の灯台にいるエララの話を聞いていきなさい。',
        choiceReady: 'わかった、すぐ広場へ出てエララを探すよ。',
        choiceSignal: 'あの中継器を急いで調べる必要があるの？',
        explainNetwork:
          'ルートネットワークが乱れると、風車も橋の指針も不安定になるの。エララが朝から灯台を計測しているから、追うべき手がかりを教えてくれるはずよ。',
        sendToElara:
          '玄関から広場へ出てエララと話してきて。小道では足元に気をつけるのよ。',
      },
      almaFollowup: {
        encourage:
          'エララは広場の灯台のそばで待っているわ。クリスタルの小道に着いたら、玄武岩の中継アーチをよく見てね。',
        afterRelay:
          '中継アーチの大気痕跡は、村の向こうで何かが目覚めた証拠ね。きっと風が次の答えを運んでくれるわ。',
      },
      elaraIntro: {
        beaconReading:
          '来てくれて助かるわ、{{playerName}}。夜明けにルートネットワーク灯台の共鳴が大きく落ちたのだけれど、クリスタルの小道から澄んだ反響が届いているの。',
        trailBrief:
          '小道の中継アーチまで登って碑文を確かめてほしいの。それと出発前に、広場の灯台と東の小島で風の計測も手伝ってもらえるかしら？',
        choiceAcceptSurvey: 'いいよ、二つの風の計測を済ませて報告する。',
        choiceFocusTrail: '先にクリスタルの小道へ向かうよ。また後で話そう。',
        surveyAccepted:
          'ありがとう。広場中央の灯台を調べ、木の橋を渡って東の小島の風見石を確認したら戻ってきてちょうだい。',
        trailFarewell:
          'わかったわ。クリスタルの小道への入口は広場の北東よ。時間ができたら、風の調査はいつでも声をかけてね。',
      },
      elaraSurveyTurnIn: {
        receiveReadings:
          '記録を受け取ったわ。広場の灯台の脈動と東の小島の反響が、風の丘から下る大気周波数とぴったり一致している。',
        confirmNimbo:
          '立派な現地調査ね。これでルートネットワークの記録台帳が整ったわ。小道の先で目覚めつつある存在も追いやすくなるはずよ。',
      },
      elaraFollowup: {
        offerSurveyAgain:
          '広場の上空の気流はまだ安定しているわ。灯台と東の小島で風の計測を手伝ってくれる？',
        choiceLater: 'また後にするよ、ありがとう。',
        statusCheck:
          'ブリーズ村の記録は最新よ。北のクリスタルの小道も、東の小島の木橋も通れる状態だわ。',
      },
    },
    quests: {
      aldeaSignal: {
        title: 'ブリーズ村の脈動',
        summary:
          'ブリーズ村でルートネットワークの信号が弱まっている。ダリオの地図を確かめ、アルマとエララに相談してクリスタルの小道の中継アーチを目指そう。',
        reward: 'ブリーズ村の日誌に共鳴座標を記録',
        objectives: {
          inspectDesk: {
            label: '机の上のダリオの手帳を調べる',
            hint: 'ミトの家の机に近づき、Eキーで調べます。',
          },
          talkAlma: {
            label: '座標についてアルマと話す',
            hint: 'ミトの家の中にいるアルマに話しかけます。',
          },
          talkElara: {
            label: 'ブリーズ村広場でエララに相談する',
            hint: '広場へ出て中央の灯台近くにいるエララを探します。',
          },
          inspectRelay: {
            label: 'クリスタルの小道の中継アーチを調べる',
            hint: '広場の北側から小道へ進み、吊り橋を渡ります。',
          },
        },
      },
      windSurvey: {
        title: '東風の現地計測',
        summary:
          'エララは弱まった中央灯台の脈動と、東の小島の見晴らし台に届く風向きを照合しようとしている。',
        reward: 'エララ署名のルートネットワーク観測記録',
        objectives: {
          inspectBeacon: {
            label: '広場中央の灯台を調べる',
            hint: 'ブリーズ村広場の古い灯台の根元に近づきます。',
          },
          inspectIslet: {
            label: '東の小島の風見石を観察する',
            hint: '広場の東にある木の橋を渡ります。',
          },
          reportElara: {
            label: '二つの計測結果をエララに報告する',
            hint: 'ブリーズ村広場のエララのもとへ戻ります。',
          },
        },
      },
    },
  },
  minimap: {
    ariaLabel: 'エリアコンパスとミニマップ',
    mapAria: '現在エリアのミニマップ',
    toggleKey: 'M',
    collapseAria: 'ミニマップを折りたたむ',
    expandAria: 'ミニマップを展開する',
    distanceMeters: '{{meters}} m',
    viaPortal: '{{portal}}経由',
    legendPortal: '出口',
    legendNpc: 'NPC',
    legendInspect: '地点',
    cardinals: {
      N: '北',
      NE: '北東',
      E: '東',
      SE: '南東',
      S: '南',
      SW: '南西',
      W: '西',
      NW: '北西',
    },
  },
} as const satisfies TranslationCatalog;

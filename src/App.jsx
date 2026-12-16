import React, { useState, useEffect, useRef } from 'react';
import {
  Camera,
  Upload,
  Sparkles,
  Calculator,
  History,
  Settings,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  TrendingUp,
  Download,
  Trash2,
  Search,
  Image as ImageIcon,
  RefreshCw,
  ChevronRight,
  Info,
  Store,
  Percent,
  Truck,
  Tag,
  FileText,
  X,
  Sliders,
  UserCheck,
  MapPin,
  Briefcase,
  CreditCard,
  Eye,
  Edit3,
  Key,
  HardDrive,
} from 'lucide-react';

// --- デフォルトAPIキー・モデル設定（アプリ内の「設定」画面からいつでも変更可能） ---
const DEFAULT_API_KEY = '';
const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

// --- ローカルストレージ保存キー（APK単体でもアプリ終了後にデータが消えないように永続化） ---
const STORAGE_KEYS = {
  LEDGER: 'kobutsu_ai_ledger_v1',
  SETTINGS: 'kobutsu_ai_settings_v1',
  API_KEY: 'kobutsu_ai_gemini_key_v1',
  MODEL: 'kobutsu_ai_gemini_model_v1',
};

// --- ジャンル定義 ---
const GENRES = [
  { id: 'brand', label: 'ブランド品・時計', hint: 'バッグ・財布・腕時計・ジュエリー等' },
  { id: 'camera', label: 'カメラ・レンズ', hint: '一眼レフ・ミラーレス・オールドレンズ等' },
  { id: 'appliance', label: '家電・PC・スマホ', hint: 'オーディオ・生活家電・パソコン・スマホ等' },
  { id: 'hobby', label: '釣具・ホビー・楽器', hint: 'リール・ロッド・フィギュア・ギター等' },
  { id: 'apparel', label: 'アパレル・スニーカー', hint: '古着・ハイブランド衣類・限定スニーカー等' },
  { id: 'other', label: 'その他・骨董・雑貨', hint: '工具・食器・スポーツ用品・一般雑貨等' },
];

// --- 6段階コンディション定義 ---
const DEFAULT_CONDITION_MULTIPLIERS = {
  '新品未使用': 1.35,
  '美品': 1.15,
  '中古相応': 1.0,
  '傷あり': 0.8,
  '難あり': 0.55,
  'ジャンク': 0.25,
};

const CONDITION_TIERS = [
  {
    id: '新品未使用',
    label: '新品未使用',
    shortDesc: '未開封・未使用品',
    multiplier: 1.35,
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    activeBtnClass: 'bg-emerald-600 text-white border-emerald-600 shadow-sm',
  },
  {
    id: '美品',
    label: '美品',
    shortDesc: '使用感極小・綺麗',
    multiplier: 1.15,
    badgeClass: 'bg-blue-100 text-blue-800 border-blue-300',
    activeBtnClass: 'bg-blue-600 text-white border-blue-600 shadow-sm',
  },
  {
    id: '中古相応',
    label: '中古相応',
    shortDesc: '一般的な使用感',
    multiplier: 1.0,
    badgeClass: 'bg-slate-100 text-slate-800 border-slate-300',
    activeBtnClass: 'bg-slate-800 text-white border-slate-800 shadow-sm',
  },
  {
    id: '傷あり',
    label: '傷あり',
    shortDesc: '目立つ傷・汚れ',
    multiplier: 0.8,
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-300',
    activeBtnClass: 'bg-amber-600 text-white border-amber-600 shadow-sm',
  },
  {
    id: '難あり',
    label: '難あり',
    shortDesc: '一部不具合・欠品',
    multiplier: 0.55,
    badgeClass: 'bg-orange-100 text-orange-800 border-orange-300',
    activeBtnClass: 'bg-orange-600 text-white border-orange-600 shadow-sm',
  },
  {
    id: 'ジャンク',
    label: 'ジャンク',
    shortDesc: '動作不可・部品取',
    multiplier: 0.25,
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-300',
    activeBtnClass: 'bg-rose-600 text-white border-rose-600 shadow-sm',
  },
];

const normalizeConditionLabel = (rawLabel) => {
  if (!rawLabel) return '中古相応';
  const exact = CONDITION_TIERS.find((t) => t.id === rawLabel);
  if (exact) return exact.id;
  if (rawLabel.includes('新品') || rawLabel.includes('未使用')) return '新品未使用';
  if (rawLabel.includes('美品') || rawLabel.includes('極上') || rawLabel.includes('S') || rawLabel.includes('A')) return '美品';
  if (rawLabel.includes('ジャンク') || rawLabel.includes('不動') || rawLabel.includes('破損')) return 'ジャンク';
  if (rawLabel.includes('難あり') || rawLabel.includes('訳あり') || rawLabel.includes('不具合')) return '難あり';
  if (rawLabel.includes('傷') || rawLabel.includes('汚れ') || rawLabel.includes('C')) return '傷あり';
  return '中古相応';
};

const SALES_PLATFORMS = [
  { id: 'mercari', name: 'メルカリ（手数料 10%）', feeRate: 10.0 },
  { id: 'yahoo_premium', name: 'ヤフオク！LYP会員（手数料 8.8%）', feeRate: 8.8 },
  { id: 'yahoo_std', name: 'ヤフオク！一般（手数料 10%）', feeRate: 10.0 },
  { id: 'rakuma', name: '楽天ラクマ（手数料 6〜10%）', feeRate: 7.0 },
  { id: 'store', name: '店頭・自社EC販売（手数料 3.5%）', feeRate: 3.5 },
];

const ID_VERIFICATION_METHODS = [
  '運転免許証',
  'マイナンバーカード（表面）',
  'パスポート',
  '在留カード・特別永住者証明書',
  '住民票の写し等（非対面取引）',
  'その他公的証明書',
];

const createSampleSvgDataUrl = (bgColor, title, subtitle, accentColor) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="450" viewBox="0 0 600 450">
    <defs>
      <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${bgColor}" />
        <stop offset="100%" stop-color="#0f172a" />
      </linearGradient>
    </defs>
    <rect width="600" height="450" fill="url(#g)" rx="24" />
    <circle cx="300" cy="195" r="88" fill="none" stroke="${accentColor}" stroke-width="6" opacity="0.85" />
    <circle cx="300" cy="195" r="56" fill="${accentColor}" opacity="0.2" />
    <text x="300" y="203" font-family="sans-serif" font-size="22" font-weight="bold" fill="#ffffff" text-anchor="middle">${title}</text>
    <text x="300" y="325" font-family="sans-serif" font-size="18" fill="#cbd5e1" text-anchor="middle">${subtitle}</text>
    <text x="300" y="360" font-family="sans-serif" font-size="13" fill="#94a3b8" text-anchor="middle">SAMPLE TEST ITEM</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
};

const SAMPLE_CASES = [
  {
    id: 'sample-camera',
    title: 'ミラーレス一眼カメラ',
    genre: 'camera',
    imageUrl: createSampleSvgDataUrl('#1e3a8a', 'SONY α7 III', 'ILCE-7M3 ボディ', '#38bdf8'),
    data: {
      brand: 'SONY（ソニー）',
      itemName: 'α7 III ボディ（フルサイズミラーレス一眼）',
      modelNumber: 'ILCE-7M3',
      confidence: 'High',
      conditionRank: 'A',
      conditionLabel: '美品',
      conditionReason: 'ボディ角のスレがわずかで、マウント部・液晶画面ともに綺麗な状態を維持しています。',
      priceMin: 118000,
      priceMedian: 129000,
      priceMax: 142000,
      marketTrend: '中古市場で回転率が非常に高い定番人気機種。値崩れしにくく安定した需要があります。',
      inspectionPoints: [
        'センサー面のホコリ・カビ・傷の有無をLEDライトで確認',
        'シャッター回数（ショット数）の確認（3万回以下なら高評価）',
        'SDカードスロット1・2の読み込みとダイヤル誤作動チェック',
      ],
      missingAccessoriesImpact: '純正バッテリー（NP-FZ100）・チャージャー欠品時は約5,000円〜8,000円の減額目安です。',
    },
  },
  {
    id: 'sample-bag',
    title: 'ハイブランドバッグ',
    genre: 'brand',
    imageUrl: createSampleSvgDataUrl('#78350f', 'LOUIS VUITTON', 'ネヴァーフルMM モノグラム', '#fbbf24'),
    data: {
      brand: 'LOUIS VUITTON（ルイ・ヴィトン）',
      itemName: 'ネヴァーフルMM モノグラム トートバッグ',
      modelNumber: 'M40995',
      confidence: 'High',
      conditionRank: 'B',
      conditionLabel: '中古相応',
      conditionReason: 'ヌメ革ハンドルに飴色のヤケと軽度のシミが見られますが、角スレや破れはなく実用良好です。',
      priceMin: 95000,
      priceMedian: 115000,
      priceMax: 138000,
      marketTrend: '定価高騰に伴い中古相場も堅調。ポーチ付属の有無で最終売価が大きく変動します。',
      inspectionPoints: [
        '内ポケット裏のシリアル刻印（またはICチップ反応）とフォント形状',
        'ヌメ革のコバ塗り・ステッチの縫い目間隔の均一性',
        '付属の取り外し可能ポーチが揃っているか確認',
      ],
      missingAccessoriesImpact: '付属ポーチ欠品の場合は相場から約20,000円〜25,000円ほど売価が下がります。',
    },
  },
  {
    id: 'sample-reel',
    title: 'スピニングリール',
    genre: 'hobby',
    imageUrl: createSampleSvgDataUrl('#065f46', 'SHIMANO STELLA', '22ステラ C3000XG', '#34d399'),
    data: {
      brand: 'SHIMANO（シマノ）',
      itemName: '22 ステラ C3000XG スピニングリール',
      modelNumber: '043924',
      confidence: 'High',
      conditionRank: 'A',
      conditionLabel: '美品',
      conditionReason: 'スプールエッジに爪にかかる傷はなく、ローター・ベール周りも使用感の少ない美品です。',
      priceMin: 56000,
      priceMedian: 62000,
      priceMax: 68000,
      marketTrend: 'フラッグシップ機のため季節を問わず即売れしやすい商材。巻き心地（ゴリ・シャリ感）が査定の鍵です。',
      inspectionPoints: [
        'ハンドル回転時のギアのゴリ感・シャリ音・異音の有無',
        'スプールエッジ全周の微細な傷チェック（ラインブレイク原因）',
        'ラインローラーの固着およびベール返りのスムーズさ',
      ],
      missingAccessoriesImpact: '専用リール袋・調整ワッシャー・外箱が欠品している場合は3,000円〜4,000円減額を見込みます。',
    },
  },
];

export default function App() {
  const [activeTab, setActiveTab] = useState('assess');

  // --- APIキー＆モデル設定状態（localStorage またはデフォルト値から読み込み） ---
  const [userApiKey, setUserApiKey] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.API_KEY) || DEFAULT_API_KEY;
    } catch {
      return DEFAULT_API_KEY;
    }
  });

  const [userModel, setUserModel] = useState(() => {
    try {
      const savedModel = localStorage.getItem(STORAGE_KEYS.MODEL);
      if (!savedModel || savedModel === 'gemini-2.5-flash') {
        return DEFAULT_GEMINI_MODEL;
      }
      return savedModel;
    } catch {
      return DEFAULT_GEMINI_MODEL;
    }
  });

  // --- アプリ全体設定（端末内ストレージ永続化） ---
  const [settings, setSettings] = useState(() => {
    const base = {
      defaultMarginRate: 30,
      platformId: 'mercari',
      defaultFeeRate: 10.0,
      defaultShippingCost: 1000,
      storeName: '古物商サポート店舗',
      conditionMultipliers: { ...DEFAULT_CONDITION_MULTIPLIERS },
    };
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          ...base,
          ...parsed,
          conditionMultipliers: {
            ...DEFAULT_CONDITION_MULTIPLIERS,
            ...(parsed.conditionMultipliers || {}),
          },
        };
      }
    } catch {}
    return base;
  });

  // --- 査定履歴・古物台帳データ（端末内ストレージ永続化） ---
  const [ledgerItems, setLedgerItems] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.LEDGER);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // --- 査定画面の入力・解析状態 ---
  const [selectedGenre, setSelectedGenre] = useState('brand');
  const [preSelectedCondition, setPreSelectedCondition] = useState('AUTO');
  const [imagePreview, setImagePreview] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState(null);
  const [lastApiError, setLastApiError] = useState('');

  // --- シミュレーター数値 ---
  const [activeCondition, setActiveCondition] = useState('中古相応');
  const [baseStandardPrice, setBaseStandardPrice] = useState(50000);
  const [conditionMultipliers, setConditionMultipliers] = useState(() => ({
    ...DEFAULT_CONDITION_MULTIPLIERS,
    ...(settings.conditionMultipliers || {}),
  }));
  const [showMultiplierDrawer, setShowMultiplierDrawer] = useState(false);
  const [conditionAdjustedInfo, setConditionAdjustedInfo] = useState(null);
  const [simSellPrice, setSimSellPrice] = useState(50000);
  const [simMarginRate, setSimMarginRate] = useState(settings.defaultMarginRate);
  const [simFeeRate, setSimFeeRate] = useState(settings.defaultFeeRate);
  const [simShippingCost, setSimShippingCost] = useState(settings.defaultShippingCost);

  // --- 売主＆本人確認情報 ---
  const [showSellerFormInAssess, setShowSellerFormInAssess] = useState(false);
  const [sellerInfo, setSellerInfo] = useState({
    sellerName: '',
    sellerAge: '',
    sellerOccupation: '',
    sellerAddress: '',
    idType: '運転免許証',
    idNumber: '',
    idImage: null,
  });

  const [editingLedgerSeller, setEditingLedgerSeller] = useState(null);
  const [previewIdImageModal, setPreviewIdImageModal] = useState(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [conditionFilter, setConditionFilter] = useState('ALL');

  const [toast, setToast] = useState(null);
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const idFileInputRef = useRef(null);
  const modalIdFileInputRef = useRef(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 3500);
  };

  // 永続化ヘルパー
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.LEDGER, JSON.stringify(ledgerItems));
    } catch (e) {
      console.warn('Ledger local save warning:', e);
    }
  }, [ledgerItems]);

  const updateSettingsAndSave = (updaterFn) => {
    setSettings((prev) => {
      const next = typeof updaterFn === 'function' ? updaterFn(prev) : updaterFn;
      try {
        localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handleSaveApiKey = (newKey) => {
    const trimmed = newKey.trim();
    setUserApiKey(trimmed);
    try {
      localStorage.setItem(STORAGE_KEYS.API_KEY, trimmed);
    } catch {}
  };

  const handleSaveModel = (newModel) => {
    const trimmed = newModel.trim();
    setUserModel(trimmed);
    try {
      localStorage.setItem(STORAGE_KEYS.MODEL, trimmed || DEFAULT_GEMINI_MODEL);
    } catch {}
  };

  // --- 買取上限額・利益計算ロジック ---
  const feeAmount = Math.round(simSellPrice * (simFeeRate / 100));
  const targetProfitAmount = Math.round(simSellPrice * (simMarginRate / 100));
  const rawMaxBuyPrice = simSellPrice - feeAmount - simShippingCost - targetProfitAmount;
  const maxBuyPrice = Math.max(0, Math.floor(rawMaxBuyPrice / 100) * 100);
  const actualExpectedProfit = Math.max(0, simSellPrice - feeAmount - simShippingCost - maxBuyPrice);
  const actualMarginPercent =
    simSellPrice > 0 ? ((actualExpectedProfit / simSellPrice) * 100).toFixed(1) : '0.0';

  // --- 画像リサイズ処理（DataURL -> 1024px以内JPEG軽量化） ---
  const resizeDataUrl = (rawDataUrl, maxSize = 1024, quality = 0.85) =>
    new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        if (width > height) {
          if (width > maxSize) {
            height = Math.round((height * maxSize) / width);
            width = maxSize;
          }
        } else {
          if (height > maxSize) {
            width = Math.round((width * maxSize) / height);
            height = maxSize;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => resolve(rawDataUrl);
      img.src = rawDataUrl;
    });

  // --- Androidネイティブカメラ＆ギャラリー起動（APK環境とWebプレビュー両対応） ---
  const handleCapturePhoto = async (sourceType = 'CAMERA') => {
    const nativeCamera =
      typeof window !== 'undefined' ? window.Capacitor?.Plugins?.Camera : null;

    if (nativeCamera && typeof nativeCamera.getPhoto === 'function') {
      try {
        const photo = await nativeCamera.getPhoto({
          quality: 85,
          allowEditing: false,
          resultType: 'dataUrl',
          source: sourceType === 'PHOTOS' ? 'PHOTOS' : 'CAMERA',
          promptLabelHeader: '商品写真の取得方法',
          promptLabelPhoto: 'アルバム・ギャラリーから選択',
          promptLabelPicture: 'カメラで新しく撮影する',
          promptLabelCancel: 'キャンセル',
        });

        if (photo && photo.dataUrl) {
          const optimized = await resizeDataUrl(photo.dataUrl, 1024, 0.85);
          setImagePreview(optimized);
          setAnalysisResult(null);
          setLastApiError('');
        }
        return;
      } catch (err) {
        const msg = String(err?.message || err || '');
        if (msg.toLowerCase().includes('cancel')) return;
      }
    }

    // Webブラウザ環境またはプラグイン未導入時は標準file inputへフォールバック
    if (sourceType === 'CAMERA' && cameraInputRef.current) {
      cameraInputRef.current.click();
    } else if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  // --- 身分証専用カメラ起動 ---
  const handleCaptureIdDocument = async (onSuccess) => {
    const nativeCamera =
      typeof window !== 'undefined' ? window.Capacitor?.Plugins?.Camera : null;

    if (nativeCamera && typeof nativeCamera.getPhoto === 'function') {
      try {

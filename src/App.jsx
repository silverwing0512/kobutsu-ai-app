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
        const photo = await nativeCamera.getPhoto({
          quality: 85,
          allowEditing: false,
          resultType: 'dataUrl',
          source: 'PROMPT',
          promptLabelHeader: '本人確認書類の取得',
          promptLabelPhoto: 'アルバムから選択',
          promptLabelPicture: 'カメラで身分証を撮影',
          promptLabelCancel: 'キャンセル',
        });
        if (photo && photo.dataUrl) {
          const optimized = await resizeDataUrl(photo.dataUrl, 960, 0.82);
          onSuccess(optimized);
          showToast('本人確認書類の画像を取り込みました');
        }
        return true;
      } catch (err) {
        const msg = String(err?.message || err || '');
        if (msg.toLowerCase().includes('cancel')) return true;
        return false;
      }
    }
    return false;
  };

  const processImageFile = (file) => {
    if (!file || !file.type.startsWith('image/')) {
      showToast('画像ファイル（JPG / PNG / WebP等）を選択してください', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = async (e) => {
      const optimized = await resizeDataUrl(e.target.result, 1024, 0.85);
      setImagePreview(optimized);
      setAnalysisResult(null);
      setLastApiError('');
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      processImageFile(e.target.files[0]);
      e.target.value = '';
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processImageFile(e.dataTransfer.files[0]);
    }
  };

  const processIdDocumentFile = (file, onSuccess) => {
    if (!file || !file.type.startsWith('image/')) {
      showToast('本人確認書類の画像ファイルを選択してください', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = async (e) => {
      const optimized = await resizeDataUrl(e.target.result, 960, 0.82);
      onSuccess(optimized);
      showToast('本人確認書類の画像を取り込みました');
    };
    reader.readAsDataURL(file);
  };

  const getMultiplier = (condId, customMap = conditionMultipliers) => {
    if (customMap && typeof customMap[condId] === 'number' && !Number.isNaN(customMap[condId])) {
      return customMap[condId];
    }
    const found = CONDITION_TIERS.find((t) => t.id === condId);
    return found ? found.multiplier : 1.0;
  };

  const handleResultConditionChange = (newCondId) => {
    const prevCond = activeCondition;
    setActiveCondition(newCondId);

    const newMult = getMultiplier(newCondId);
    const recalculatedSell = Math.max(
      100,
      Math.round((baseStandardPrice * newMult) / 100) * 100
    );

    setSimSellPrice(recalculatedSell);
    setConditionAdjustedInfo({
      label: newCondId,
      multiplier: newMult,
      from: prevCond,
    });
  };

  const handleMultiplierChange = (condId, nextVal) => {
    const parsedNum = Number(nextVal);
    if (Number.isNaN(parsedNum)) return;
    const sanitized = Math.max(0.05, Math.min(3.0, Math.round(parsedNum * 100) / 100));
    const updatedMap = {
      ...conditionMultipliers,
      [condId]: sanitized,
    };
    setConditionMultipliers(updatedMap);

    if (condId === activeCondition) {
      const recalculatedSell = Math.max(
        100,
        Math.round((baseStandardPrice * sanitized) / 100) * 100
      );
      setSimSellPrice(recalculatedSell);
      setConditionAdjustedInfo({
        label: condId,
        multiplier: sanitized,
        from: '掛け率調整',
      });
    }
  };

  const handleLoadSample = (sampleCase) => {
    setSelectedGenre(sampleCase.genre);
    setImagePreview(sampleCase.imageUrl);
    setAnalysisResult(sampleCase.data);
    setLastApiError('');

    const currentMultipliers = {
      ...DEFAULT_CONDITION_MULTIPLIERS,
      ...(settings.conditionMultipliers || {}),
    };
    setConditionMultipliers(currentMultipliers);

    const targetCond =
      preSelectedCondition !== 'AUTO'
        ? preSelectedCondition
        : normalizeConditionLabel(sampleCase.data.conditionLabel);
    const detectedMult = getMultiplier(
      normalizeConditionLabel(sampleCase.data.conditionLabel),
      currentMultipliers
    );
    const standardBase = Math.round(sampleCase.data.priceMedian / detectedMult);
    const targetMult = getMultiplier(targetCond, currentMultipliers);
    const initialSell = Math.max(100, Math.round((standardBase * targetMult) / 100) * 100);
    setActiveCondition(targetCond);
    setBaseStandardPrice(standardBase);
    setSimSellPrice(initialSell);
    setConditionAdjustedInfo(
      preSelectedCondition !== 'AUTO'
        ? { label: targetCond, multiplier: targetMult, from: '事前指定' }
        : null
    );
    showToast(`サンプル「${sampleCase.title}」を読み込みました`);
  };

  // --- Gemini API による画像査定実行 ---
  const handleRunAssessment = async () => {
    if (!imagePreview) {
      showToast('先に商品の写真を撮影または選択してください', 'error');
      return;
    }

    const activeKey = (userApiKey || '').trim();
    if (!activeKey) {
      setLastApiError(
        'Gemini APIキーが未設定です。「利益・設定」タブの一番上で APIキーを保存してください。'
      );
      showToast('先に「利益・設定」タブでGemini APIキーを入力してください', 'error');
      return;
    }

    const activeModel = (userModel || DEFAULT_GEMINI_MODEL).trim();

    setIsAnalyzing(true);
    setAnalysisResult(null);
    setLastApiError('');

    try {
      const base64Data = imagePreview.split(',')[1];
      const mimeType = imagePreview.split(';')[0].split(':')[1] || 'image/jpeg';

      const selectedGenreObj = GENRES.find((g) => g.id === selectedGenre);
      const conditionPromptHint =
        preSelectedCondition === 'AUTO'
          ? '写真から判断できる最も適切なコンディションを「新品未使用」「美品」「中古相応」「傷あり」「難あり」「ジャンク」のいずれか1つで判定してください。'
          : `査定担当者によりコンディションは「${preSelectedCondition}」と指定されています。その状態ランクを前提に中古相場レンジを算出してください。`;

      const prompt = `あなたは経験豊富な日本の古物鑑定士・リユースバイヤーです。
アップロードされた商品画像を解析し、以下の情報をJSON形式のみで出力してください（Markdownコードブロック不要）。

対象ジャンルヒント: ${selectedGenreObj ? selectedGenreObj.label : 'その他一般'}
状態条件: ${conditionPromptHint}

出力JSONスキーマ:
{
  "brand": "推定ブランド・メーカー名（不明な場合は「不明」）",
  "itemName": "商品名・シリーズ名",
  "modelNumber": "推定型番（読み取れない・不明な場合は「型番不明」）",
  "confidence": "High | Medium | Low",
  "conditionRank": "S | A | B | C | D",
  "conditionLabel": "新品未使用 | 美品 | 中古相応 | 傷あり | 難あり | ジャンク のいずれか1つ",
  "conditionReason": "外観・傷・付属品から判断した状態の根拠（日本語1〜2文）",
  "priceMin": 数値(日本円・中古販売相場の最小値),
  "priceMedian": 数値(日本円・中古販売相場の中央値),
  "priceMax": 数値(日本円・中古販売相場の最大値),
  "marketTrend": "需要動向や売れやすさのコメント（日本語1〜2文）",
  "inspectionPoints": ["真贋や動作確認で現場チェックすべきポイント1", "ポイント2", "ポイント3"],
  "missingAccessoriesImpact": "箱・保証書・付属品欠品時の減額目安アドバイス"
}`;

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(activeModel)}:generateContent?key=${encodeURIComponent(activeKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: prompt },
                  {
                    inlineData: {
                      mimeType,
                      data: base64Data,
                    },
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.2,
              responseMimeType: 'application/json',
            },
          }),
        }
      );

      if (!response.ok) {
        const errBody = await response.json().catch(() => ({}));
        const detailMsg = errBody?.error?.message || `HTTP ${response.status}`;
        throw new Error(detailMsg);
      }

      const data = await response.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
      const cleanedJson = rawText.replace(/```json|```/g, '').trim();
      const parsed = JSON.parse(cleanedJson);

      const resolvedCondition =
        preSelectedCondition !== 'AUTO'
          ? preSelectedCondition
          : normalizeConditionLabel(parsed.conditionLabel);

      const currentMultipliers = {
        ...DEFAULT_CONDITION_MULTIPLIERS,
        ...(settings.conditionMultipliers || {}),
      };
      setConditionMultipliers(currentMultipliers);

      const detectedCond = normalizeConditionLabel(parsed.conditionLabel);
      const detectedMult = getMultiplier(detectedCond, currentMultipliers);
      const medianPrice = Number(parsed.priceMedian) || 10000;
      const standardBase = Math.round(medianPrice / (detectedMult || 1));

      const targetMult = getMultiplier(resolvedCondition, currentMultipliers);
      const initialSell = Math.max(100, Math.round((standardBase * targetMult) / 100) * 100);

      setAnalysisResult({
        ...parsed,
        conditionLabel: resolvedCondition,
      });
      setActiveCondition(resolvedCondition);
      setBaseStandardPrice(standardBase);
      setSimSellPrice(initialSell);
      setConditionAdjustedInfo(
        preSelectedCondition !== 'AUTO'
          ? { label: resolvedCondition, multiplier: targetMult, from: '事前指定' }
          : null
      );
      showToast('AI査定が完了しました');
    } catch (error) {
      console.error('Assessment error:', error);
      const msg = error?.message || '通信エラー';
      setLastApiError(`AI査定エラー詳細 (${activeModel}): ${msg}`);
      showToast('AI査定に失敗しました。画面のエラー詳細をご確認ください。', 'error');
    } finally {
      setIsAnalyzing(false);
    }
  };

  // --- 古物台帳への保存処理 ---
  const handleSaveToLedger = () => {
    if (!analysisResult) return;

    const genreLabel = GENRES.find((g) => g.id === selectedGenre)?.label || 'その他';
    const docId = `KB-${Date.now().toString().slice(-6)}`;
    const newEntry = {
      id: docId,
      sortTimestamp: Date.now(),
      createdAt: new Date().toLocaleString('ja-JP', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }),
      genre: genreLabel,
      brand: analysisResult.brand || '不明',
      itemName: analysisResult.itemName || '名称未設定',
      modelNumber: analysisResult.modelNumber || '型番不明',
      conditionRank: analysisResult.conditionRank || 'B',
      conditionLabel: activeCondition,
      conditionMultiplier: getMultiplier(activeCondition),
      estimatedSellPrice: simSellPrice,
      maxBuyPrice: maxBuyPrice,
      expectedProfit: actualExpectedProfit,
      marginRate: simMarginRate,
      status: '査定済',
      memo: '',
      thumbnail: imagePreview,
      sellerName: sellerInfo.sellerName.trim(),
      sellerAge: sellerInfo.sellerAge.trim(),
      sellerOccupation: sellerInfo.sellerOccupation.trim(),
      sellerAddress: sellerInfo.sellerAddress.trim(),
      idType: sellerInfo.idType,
      idNumber: sellerInfo.idNumber.trim(),
      idImage: sellerInfo.idImage,
    };

    setLedgerItems((prev) => [newEntry, ...prev]);
    showToast('査定結果と本人確認情報を古物台帳に保存しました');

    setSellerInfo({
      sellerName: '',
      sellerAge: '',
      sellerOccupation: '',
      sellerAddress: '',
      idType: '運転免許証',
      idNumber: '',
      idImage: null,
    });
    setShowSellerFormInAssess(false);
  };

  const handleUpdateLedgerStatus = (id, newStatus) => {
    setLedgerItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status: newStatus } : item))
    );
    showToast(`ステータスを「${newStatus}」に更新しました`);
  };

  const handleUpdateLedgerMemo = (id, memo) => {
    setLedgerItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, memo } : item))
    );
  };

  const handleDeleteLedgerItem = (id) => {
    setLedgerItems((prev) => prev.filter((item) => item.id !== id));
    showToast('履歴を削除しました');
  };

  const handleSaveEditedLedgerSeller = () => {
    if (!editingLedgerSeller) return;
    const updatedFields = {
      sellerName: editingLedgerSeller.sellerName || '',
      sellerAge: editingLedgerSeller.sellerAge || '',
      sellerOccupation: editingLedgerSeller.sellerOccupation || '',
      sellerAddress: editingLedgerSeller.sellerAddress || '',
      idType: editingLedgerSeller.idType || '運転免許証',
      idNumber: editingLedgerSeller.idNumber || '',
      idImage: editingLedgerSeller.idImage || null,
    };

    setLedgerItems((prev) =>
      prev.map((item) =>
        item.id === editingLedgerSeller.id ? { ...item, ...updatedFields } : item
      )
    );
    setEditingLedgerSeller(null);
    showToast('売主・本人確認情報を台帳に更新しました');
  };

  const handleExportCsv = () => {
    if (ledgerItems.length === 0) {
      showToast('エクスポートする査定履歴がありません', 'error');
      return;
    }

    const headers = [
      '管理番号',
      '取引・査定日時',
      'ステータス',
      'ジャンル',
      'ブランド・メーカー',
      '商品名',
      '型番',
      'コンディション',
      '適用掛け率',
      '想定販売価格(円)',
      '推奨買取上限額(円)',
      '見込み粗利(円)',
      '目標粗利率(%)',
      '相手方氏名',
      '相手方年齢',
      '相手方職業',
      '相手方住所',
      '本人確認方法',
      '証明書番号・備考',
      '本人確認書類画像',
      '検品・取引メモ',
    ];

    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;

    const rows = ledgerItems.map((item) =>
      [
        item.id,
        item.createdAt,
        item.status,
        item.genre,
        item.brand,
        item.itemName,
        item.modelNumber,
        item.conditionLabel || item.conditionRank,
        item.conditionMultiplier ? `×${Number(item.conditionMultiplier).toFixed(2)}` : '×1.00',
        item.estimatedSellPrice,
        item.maxBuyPrice,
        item.expectedProfit,
        item.marginRate,
        item.sellerName || '',
        item.sellerAge || '',
        item.sellerOccupation || '',
        item.sellerAddress || '',
        item.idType || '',
        item.idNumber || '',
        item.idImage ? '保存済' : '未添付',
        item.memo,
      ]
        .map(escapeCsv)
        .join(',')
    );

    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `古物査定台帳_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('古物台帳CSVをダウンロードしました');
  };

  const filteredLedger = ledgerItems.filter((item) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      item.itemName.toLowerCase().includes(q) ||
      item.brand.toLowerCase().includes(q) ||
      item.modelNumber.toLowerCase().includes(q) ||
      item.id.toLowerCase().includes(q) ||
      (item.sellerName || '').toLowerCase().includes(q) ||
      (item.sellerAddress || '').toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
    const itemCond = normalizeConditionLabel(item.conditionLabel || item.conditionRank);
    const matchesCondition = conditionFilter === 'ALL' || itemCond === conditionFilter;
    return matchesSearch && matchesStatus && matchesCondition;
  });

  const contractedItems = ledgerItems.filter((i) => i.status === '買取成約');
  const totalBuyAmount = contractedItems.reduce((sum, i) => sum + (i.maxBuyPrice || 0), 0);
  const totalExpectedProfit = contractedItems.reduce((sum, i) => sum + (i.expectedProfit || 0), 0);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans pb-24 sm:pb-16">
      {/* トースト通知 */}
      {toast && (
        <div
          className={`fixed bottom-20 sm:bottom-5 right-4 sm:right-5 left-4 sm:left-auto z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg border text-sm font-medium transition-all ${
            toast.type === 'error'
              ? 'bg-rose-900 text-white border-rose-700'
              : 'bg-slate-900 text-white border-slate-700'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* 本人確認書類 画像拡大プレビューモーダル */}
      {previewIdImageModal && (
        <div
          onClick={() => setPreviewIdImageModal(null)}
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-200"
          >
            <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold">
                <UserCheck className="w-4 h-4 text-emerald-400" />
                <span>本人確認書類プレビュー（{previewIdImageModal.idType || '証明書'}）</span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewIdImageModal(null)}
                className="p-1 text-slate-300 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 bg-slate-950 flex items-center justify-center">
              <img
                src={previewIdImageModal.idImage}
                alt="本人確認書類"
                className="max-h-[65vh] w-auto object-contain rounded-lg"
              />
            </div>
            <div className="p-4 bg-slate-50 text-xs text-slate-700 space-y-1 border-t border-slate-200">
              <div className="font-bold text-slate-900">
                相手方氏名：{previewIdImageModal.sellerName || '未入力'}
                {previewIdImageModal.sellerAge ? `（${previewIdImageModal.sellerAge}歳）` : ''}
              </div>
              <div>住所：{previewIdImageModal.sellerAddress || '未入力'}</div>
              <div>
                確認方法：{previewIdImageModal.idType || '未設定'}
                {previewIdImageModal.idNumber ? ` / 番号等: ${previewIdImageModal.idNumber}` : ''}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 台帳アイテムの売主・本人確認情報 編集モーダル */}
      {editingLedgerSeller && (
        <div
          onClick={() => setEditingLedgerSeller(null)}
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-t-3xl sm:rounded-2xl max-w-lg w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200"
          >
            <div className="sticky top-0 z-10 bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold">
                <UserCheck className="w-4 h-4 text-emerald-400" />
                <span>古物台帳：相手方（売主）・本人確認の記録</span>
              </div>
              <button
                type="button"
                onClick={() => setEditingLedgerSeller(null)}
                className="p-1 text-slate-300 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80 text-slate-600">
                対象商品：<strong className="text-slate-900">{editingLedgerSeller.itemName}</strong>（管理番号:{' '}
                {editingLedgerSeller.id}）
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">相手方氏名</label>
                  <input
                    type="text"
                    placeholder="例：山田 太郎"
                    value={editingLedgerSeller.sellerName || ''}
                    onChange={(e) =>
                      setEditingLedgerSeller((prev) => ({ ...prev, sellerName: e.target.value }))
                    }
                    className="w-full h-10 px-3 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">年齢</label>
                  <input
                    type="number"
                    placeholder="例：35"
                    value={editingLedgerSeller.sellerAge || ''}
                    onChange={(e) =>
                      setEditingLedgerSeller((prev) => ({ ...prev, sellerAge: e.target.value }))
                    }
                    className="w-full h-10 px-3 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">職業</label>
                <input
                  type="text"
                  placeholder="例：会社員、自営業、公務員、学生 など"
                  value={editingLedgerSeller.sellerOccupation || ''}
                  onChange={(e) =>
                    setEditingLedgerSeller((prev) => ({
                      ...prev,
                      sellerOccupation: e.target.value,
                    }))
                  }
                  className="w-full h-10 px-3 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">住所（現住所）</label>
                <input
                  type="text"
                  placeholder="例：北海道苫小牧市表町1-1-1"
                  value={editingLedgerSeller.sellerAddress || ''}
                  onChange={(e) =>
                    setEditingLedgerSeller((prev) => ({ ...prev, sellerAddress: e.target.value }))
                  }
                  className="w-full h-10 px-3 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">本人確認書類の種類</label>
                  <select
                    value={editingLedgerSeller.idType || '運転免許証'}
                    onChange={(e) =>
                      setEditingLedgerSeller((prev) => ({ ...prev, idType: e.target.value }))
                    }
                    className="w-full h-10 px-3 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-emerald-500"
                  >
                    {ID_VERIFICATION_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    証明書番号・交付機関等（任意）
                  </label>
                  <input
                    type="text"
                    placeholder="例：第123456789012号 / 公安委員会"
                    value={editingLedgerSeller.idNumber || ''}
                    onChange={(e) =>
                      setEditingLedgerSeller((prev) => ({ ...prev, idNumber: e.target.value }))
                    }
                    className="w-full h-10 px-3 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1.5">
                  本人確認書類の写真（カメラ撮影・画像保存）
                </label>
                <input
                  ref={modalIdFileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      processIdDocumentFile(file, (url) =>
                        setEditingLedgerSeller((prev) => ({ ...prev, idImage: url }))
                      );
                    }
                  }}
                  className="hidden"
                />
                {!editingLedgerSeller.idImage ? (
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await handleCaptureIdDocument((url) =>
                        setEditingLedgerSeller((prev) => ({ ...prev, idImage: url }))
                      );
                      if (!ok) modalIdFileInputRef.current?.click();
                    }}
                    className="w-full py-4 px-3 border-2 border-dashed border-slate-300 hover:border-emerald-500 hover:bg-emerald-50/40 rounded-xl flex items-center justify-center gap-2 text-slate-700 font-bold transition-all"
                  >
                    <Camera className="w-4 h-4 text-emerald-600" />
                    <span>タップして身分証を撮影 / 画像を選択</span>
                  </button>
                ) : (
                  <div className="relative rounded-xl overflow-hidden border border-slate-300 bg-slate-900">
                    <img
                      src={editingLedgerSeller.idImage}
                      alt="本人確認書類"
                      className="w-full h-44 object-contain"
                    />
                    <div className="absolute bottom-2 right-2 flex gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await handleCaptureIdDocument((url) =>
                            setEditingLedgerSeller((prev) => ({ ...prev, idImage: url }))
                          );
                          if (!ok) modalIdFileInputRef.current?.click();
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-900/90 text-white text-[11px] font-bold border border-white/20"
                      >
                        撮り直す
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingLedgerSeller((prev) => ({ ...prev, idImage: null }))
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-[11px] font-bold"
                      >
                        削除
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditingLedgerSeller(null)}
                  className="flex-1 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm"
                >
                  キャンセル
                </button>
                <button
                  type="button"
                  onClick={handleSaveEditedLedgerSeller}
                  className="flex-2 py-3 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-sm"
                >
                  台帳情報を保存する
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ヘッダー */}
      <header className="bg-slate-900 text-white sticky top-0 z-30 border-b border-slate-800 shadow-sm pt-safe">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center shadow-inner shrink-0">
              <Sparkles className="w-5 h-5 text-slate-950" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-bold text-base sm:text-lg tracking-tight text-white truncate">
                  KOBUTSU AI 査定
                </h1>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 bg-emerald-500/20 text-emerald-300 border-emerald-500/30">
                  <HardDrive className="w-3 h-3" />
                  <span>端末保存OK</span>
                </span>
              </div>
              <p className="text-[11px] text-slate-400 hidden sm:block">
                型番特定・中古相場・買取上限額を即座に算出
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* APIキー未設定時のクイック誘導ボタン */}
            {!userApiKey && (
              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-extrabold animate-pulse shrink-0"
              >
                <Key className="w-3.5 h-3.5" />
                <span>APIキー設定</span>
              </button>
            )}

            {/* PC・タブレット用ナビゲーションタブ */}
            <nav className="hidden sm:flex items-center bg-slate-800/80 p-1 rounded-xl border border-slate-700/70">
              <button
                onClick={() => setActiveTab('assess')}
                className={`flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all ${
                  activeTab === 'assess'
                    ? 'bg-emerald-500 text-slate-950 font-bold shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Camera className="w-4 h-4" />
                <span>AI新規査定</span>
              </button>
              <button
                onClick={() => setActiveTab('history')}
                className={`flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all ${
                  activeTab === 'history'
                    ? 'bg-emerald-500 text-slate-950 font-bold shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <History className="w-4 h-4" />
                <span>査定履歴・台帳</span>
                {ledgerItems.length > 0 && (
                  <span
                    className={`ml-0.5 text-[11px] px-1.5 py-0.2 rounded-full ${
                      activeTab === 'history'
                        ? 'bg-slate-900 text-emerald-400'
                        : 'bg-slate-700 text-slate-200'
                    }`}
                  >
                    {ledgerItems.length}
                  </span>
                )}
              </button>
              <button
                onClick={() => setActiveTab('settings')}
                className={`flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all ${
                  activeTab === 'settings'
                    ? 'bg-emerald-500 text-slate-950 font-bold shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Settings className="w-4 h-4" />
                <span>利益計算・設定</span>
              </button>
            </nav>
          </div>
        </div>
      </header>

      {/* スマホアプリ風：画面下部固定ナビゲーションバー */}
      <nav className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-slate-900/95 backdrop-blur-md border-t border-slate-800 px-2 py-1.5 flex items-center justify-around shadow-2xl">
        <button
          type="button"
          onClick={() => setActiveTab('assess')}
          className={`flex-1 py-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all ${
            activeTab === 'assess' ? 'text-emerald-400 font-bold' : 'text-slate-400'
          }`}
        >
          <Camera className="w-5 h-5" />
          <span className="text-[10px]">AI新規査定</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`flex-1 py-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 relative transition-all ${
            activeTab === 'history' ? 'text-emerald-400 font-bold' : 'text-slate-400'
          }`}
        >
          <div className="relative">
            <History className="w-5 h-5" />
            {ledgerItems.length > 0 && (
              <span className="absolute -top-1.5 -right-2.5 text-[9px] font-extrabold px-1.5 rounded-full bg-emerald-500 text-slate-950">
                {ledgerItems.length}
              </span>
            )}
          </div>
          <span className="text-[10px]">古物台帳</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          className={`flex-1 py-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all ${
            activeTab === 'settings' ? 'text-emerald-400 font-bold' : 'text-slate-400'
          }`}
        >
          <Settings className="w-5 h-5" />
          <span className="text-[10px]">利益・設定</span>
        </button>
      </nav>

      {/* メインコンテンツ */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-5">
        {/* ============================================================
            TAB 1: AI新規査定画面
           ============================================================ */}
        {activeTab === 'assess' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* 左カラム */}
            <div className="lg:col-span-5 space-y-5">
              {/* ステップ1: ジャンル選択 */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200/80">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 inline-flex items-center justify-center text-xs">
                      1
                    </span>
                    査定ジャンルを選択
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2">
                  {GENRES.map((genre) => {
                    const isSelected = selectedGenre === genre.id;
                    return (
                      <button
                        key={genre.id}
                        type="button"
                        onClick={() => setSelectedGenre(genre.id)}
                        className={`text-left p-2.5 rounded-xl border transition-all ${
                          isSelected
                            ? 'border-emerald-500 bg-emerald-50/70 ring-1 ring-emerald-500'
                            : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <div
                          className={`text-xs font-bold ${
                            isSelected ? 'text-emerald-900' : 'text-slate-800'
                          }`}
                        >
                          {genre.label}
                        </div>
                        <div className="text-[10px] text-slate-500 mt-0.5 line-clamp-1">
                          {genre.hint}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* ステップ2: 商品写真撮影・アップロード */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200/80">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 inline-flex items-center justify-center text-xs">
                      2
                    </span>
                    商品写真を撮影・アップロード
                  </span>
                  {imagePreview && (
                    <button
                      type="button"
                      onClick={() => {
                        setImagePreview(null);
                        setAnalysisResult(null);
                        setLastApiError('');
                      }}
                      className="text-xs text-slate-400 hover:text-rose-600 flex items-center gap-1"
                    >
                      <X className="w-3.5 h-3.5" /> クリア
                    </button>
                  )}
                </div>

                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />

                {!imagePreview ? (
                  <div className="space-y-2.5">
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragging(true);
                      }}
                      onDragLeave={() => setIsDragging(false)}
                      onDrop={handleDrop}
                      onClick={() => handleCapturePhoto('CAMERA')}
                      className={`border-2 border-dashed rounded-2xl p-7 text-center cursor-pointer transition-all ${
                        isDragging
                          ? 'border-emerald-500 bg-emerald-50'
                          : 'border-emerald-300 bg-emerald-50/30 hover:bg-emerald-50/70'
                      }`}
                    >
                      <div className="w-12 h-12 rounded-2xl bg-emerald-500 text-white flex items-center justify-center mx-auto mb-3 shadow-sm">
                        <Camera className="w-6 h-6" />
                      </div>
                      <p className="text-sm font-extrabold text-slate-900">
                        カメラを起動して商品を撮影する
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1">
                        ※ブランドロゴ・型番タグ・全体の傷が写ると精度が向上します
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCapturePhoto('PHOTOS')}
                      className="w-full py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>スマホ内の画像（アルバム）から選ぶ</span>
                    </button>
                  </div>
                ) : (
                  <div className="relative rounded-2xl overflow-hidden bg-slate-900 border border-slate-200">
                    <img
                      src={imagePreview}
                      alt="査定対象商品"
                      className="w-full h-64 object-contain mx-auto"
                    />
                    <div className="absolute bottom-3 right-3 flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleCapturePhoto('CAMERA')}
                        className="bg-slate-900/90 hover:bg-slate-900 text-white text-xs font-bold px-3 py-1.5 rounded-lg backdrop-blur-sm border border-white/15 flex items-center gap-1.5"
                      >
                        <Camera className="w-3.5 h-3.5 text-emerald-400" /> 撮り直す
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCapturePhoto('PHOTOS')}
                        className="bg-slate-900/90 hover:bg-slate-900 text-white text-xs font-bold px-3 py-1.5 rounded-lg backdrop-blur-sm border border-white/15 flex items-center gap-1.5"
                      >
                        <Upload className="w-3.5 h-3.5" /> アルバム
                      </button>
                    </div>
                  </div>
                )}

                {/* コンディション事前指定 */}
                <div className="mt-4 pt-4 border-t border-slate-100">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <Tag className="w-3.5 h-3.5 text-emerald-600" />
                      コンディション指定（任意）
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {preSelectedCondition === 'AUTO'
                        ? '写真からAIが自動判定'
                        : `「${preSelectedCondition}」で査定`}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPreSelectedCondition('AUTO')}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                        preSelectedCondition === 'AUTO'
                          ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      AIにおまかせ
                    </button>
                    {CONDITION_TIERS.map((tier) => {
                      const isSelected = preSelectedCondition === tier.id;
                      return (
                        <button
                          key={tier.id}
                          type="button"
                          onClick={() => setPreSelectedCondition(tier.id)}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                            isSelected
                              ? tier.activeBtnClass
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {tier.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* APIエラー表示バナー */}
                {lastApiError && (
                  <div className="mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 space-y-2">
                    <div className="font-bold flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                      <span>査定を実行できませんでした</span>
                    </div>
                    <p className="leading-relaxed break-all">{lastApiError}</p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('settings')}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold text-[11px]"
                    >
                      設定画面でAPIキー・モデル名を確認する →
                    </button>
                  </div>
                )}

                {/* AI査定実行ボタン */}
                <button
                  type="button"
                  onClick={handleRunAssessment}
                  disabled={!imagePreview || isAnalyzing}
                  className={`mt-4 w-full py-3.5 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 shadow-md transition-all ${
                    !imagePreview || isAnalyzing
                      ? 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none'
                      : 'bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white active:scale-[0.99]'
                  }`}
                >
                  {isAnalyzing ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>AI鑑定士が画像を解析中...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>AI査定を実行する</span>
                    </>
                  )}
                </button>
              </div>

              {/* サンプルテスト */}
              <div className="bg-slate-100/80 rounded-2xl p-4 border border-slate-200/80">
                <div className="text-xs font-bold text-slate-700 mb-2 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-emerald-600" />
                  <span>手元に写真がない場合（サンプルで操作テスト）</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {SAMPLE_CASES.map((sample) => (
                    <button
                      key={sample.id}
                      type="button"
                      onClick={() => handleLoadSample(sample)}
                      className="bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 rounded-xl p-2 text-center transition-all shadow-2xs"
                    >
                      <div className="text-[11px] font-bold text-slate-800 truncate">
                        {sample.title}
                      </div>
                      <div className="text-[10px] text-emerald-600 font-medium mt-0.5">
                        試してみる →
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 右カラム：AI査定レポート＆買取上限シミュレーター */}
            <div className="lg:col-span-7 space-y-5">
              {!analysisResult && !isAnalyzing && (
                <div className="bg-white rounded-2xl p-10 text-center border border-slate-200/80 shadow-sm">
                  <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-4">
                    <ImageIcon className="w-7 h-7" />
                  </div>
                  <h2 className="text-base font-bold text-slate-800">
                    商品写真を撮影または選択してください
                  </h2>
                  <p className="text-xs text-slate-500 max-w-md mx-auto mt-2 leading-relaxed">
                    AIが写真から「ブランド・型番・状態ランク」を特定し、国内中古相場と目標利益を確保できる「買取上限額」を自動計算します。
                  </p>
                </div>
              )}

              {isAnalyzing && (
                <div className="bg-white rounded-2xl p-12 text-center border border-emerald-200 shadow-sm space-y-4">
                  <div className="w-12 h-12 rounded-full border-4 border-emerald-100 border-t-emerald-500 animate-spin mx-auto" />
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      型番・市場相場・真贋チェックポイントを解析中...
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">
                      通常3〜6秒程度で査定レポートが生成されます
                    </p>
                  </div>
                </div>
              )}

              {analysisResult && (
                <>
                  {/* 1. AI商品特定・中古相場レポートカード */}
                  <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-sm border border-slate-200/80 space-y-5">
                    <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 mb-1.5">
                          <span className="text-xs font-bold px-2.5 py-0.5 rounded-md bg-slate-900 text-white">
                            {analysisResult.brand}
                          </span>
                          <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
                            型番: {analysisResult.modelNumber}
                          </span>
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                              analysisResult.confidence === 'High'
                                ? 'bg-emerald-100 text-emerald-800'
                                : analysisResult.confidence === 'Medium'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            特定確信度: {analysisResult.confidence}
                          </span>
                        </div>
                        <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                          {analysisResult.itemName}
                        </h2>
                      </div>

                      <div className="flex items-center gap-2 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200">
                        <div className="text-right">
                          <div className="text-[10px] text-slate-400 font-bold">選択中状態</div>
                          <div className="text-xs font-bold text-slate-800">
                            {activeCondition}
                          </div>
                        </div>
                        <div className="w-9 h-9 rounded-lg bg-emerald-600 text-white font-black text-base flex items-center justify-center shadow-xs">
                          {analysisResult.conditionRank}
                        </div>
                      </div>
                    </div>

                    {/* 6段階コンディション切替バー */}
                    <div className="bg-slate-50/90 rounded-xl p-3.5 border border-slate-200/80">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                        <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                          <Tag className="w-3.5 h-3.5 text-emerald-600" />
                          <span>現物のコンディション選択（タップで相場・買取上限を再計算）</span>
                        </span>
                        {analysisResult.conditionLabel && (
                          <span className="text-[11px] text-slate-500">
                            AI初期判定:{' '}
                            <strong className="text-slate-700">
                              {normalizeConditionLabel(analysisResult.conditionLabel)}
                            </strong>
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                        {CONDITION_TIERS.map((tier) => {
                          const isActive = activeCondition === tier.id;
                          const mult = getMultiplier(tier.id);
                          return (
                            <button
                              key={tier.id}
                              type="button"
                              onClick={() => handleResultConditionChange(tier.id)}
                              className={`py-2 px-1.5 rounded-lg border text-center transition-all flex flex-col items-center justify-center ${
                                isActive
                                  ? tier.activeBtnClass
                                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                              }`}
                            >
                              <span className="text-[11px] font-bold leading-tight">
                                {tier.label}
                              </span>
                              <span
                                className={`text-[10px] mt-0.5 ${
                                  isActive ? 'text-white/90' : 'text-slate-400'
                                }`}
                              >
                                ×{mult.toFixed(2)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 国内中古販売相場レンジ */}
                    <div className="bg-slate-50 rounded-xl p-4 border border-slate-200/70">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
                          <TrendingUp className="w-4 h-4 text-emerald-600" />
                          国内中古市場 販売相場レンジ（フリマ・オークション目安）
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 sm:gap-4 text-center mt-2">
                        <div className="bg-white p-2.5 rounded-lg border border-slate-200/60">
                          <div className="text-[10px] text-slate-400 font-medium">安値目安</div>
                          <div className="text-sm sm:text-base font-bold text-slate-700 mt-0.5">
                            ¥{(analysisResult.priceMin || 0).toLocaleString()}
                          </div>
                        </div>
                        <div className="bg-emerald-50/70 p-2.5 rounded-lg border border-emerald-200">
                          <div className="text-[10px] text-emerald-700 font-bold">相場中央値</div>
                          <div className="text-base sm:text-lg font-extrabold text-emerald-800 mt-0.5">
                            ¥{(analysisResult.priceMedian || 0).toLocaleString()}
                          </div>
                        </div>
                        <div className="bg-white p-2.5 rounded-lg border border-slate-200/60">
                          <div className="text-[10px] text-slate-400 font-medium">高値目安</div>
                          <div className="text-sm sm:text-base font-bold text-slate-700 mt-0.5">
                            ¥{(analysisResult.priceMax || 0).toLocaleString()}
                          </div>
                        </div>
                      </div>
                      <p className="text-xs text-slate-600 mt-3 leading-relaxed">
                        <span className="font-bold text-slate-700">状態・市場分析：</span>
                        {analysisResult.conditionReason} {analysisResult.marketTrend}
                      </p>
                    </div>

                    {/* 現場検品・真贋チェックポイント */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="bg-amber-50/70 rounded-xl p-3.5 border border-amber-200/80">
                        <h3 className="text-xs font-bold text-amber-900 flex items-center gap-1.5 mb-2">
                          <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
                          <span>現物確認・真贋チェックポイント</span>
                        </h3>
                        <ul className="space-y-1.5">
                          {(analysisResult.inspectionPoints || []).map((pt, idx) => (
                            <li
                              key={idx}
                              className="text-xs text-amber-950 flex items-start gap-1.5 leading-snug"
                            >
                              <span className="text-amber-600 font-bold mt-0.5">•</span>
                              <span>{pt}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="bg-blue-50/70 rounded-xl p-3.5 border border-blue-200/80 flex flex-col justify-between">
                        <div>
                          <h3 className="text-xs font-bold text-blue-900 flex items-center gap-1.5 mb-1.5">
                            <Tag className="w-4 h-4 text-blue-600 shrink-0" />
                            <span>付属品欠品時の減額目安</span>
                          </h3>
                          <p className="text-xs text-blue-950 leading-relaxed">
                            {analysisResult.missingAccessoriesImpact}
                          </p>
                        </div>
                        <div className="mt-3 pt-2 border-t border-blue-200/60 text-[10px] text-blue-700">
                          ※最終的な真贋保証は各社の基準・鑑定機器に従ってください
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 2. 買取上限額シミュレーター */}
                  <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 overflow-hidden">
                    <div className="bg-slate-800 px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-white font-bold text-sm">
                        <Calculator className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>買取上限額シミュレーター</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const resetMap = {
                            ...DEFAULT_CONDITION_MULTIPLIERS,
                            ...(settings.conditionMultipliers || {}),
                          };
                          setConditionMultipliers(resetMap);
                          const mult = getMultiplier(activeCondition, resetMap);
                          setSimSellPrice(Math.max(100, Math.round((baseStandardPrice * mult) / 100) * 100));
                          setSimMarginRate(settings.defaultMarginRate);
                          setSimFeeRate(settings.defaultFeeRate);
                          setSimShippingCost(settings.defaultShippingCost);
                          showToast('掛け率と計算条件を初期値にリセットしました');
                        }}
                        className="text-xs text-slate-300 hover:text-white underline py-1 px-2"
                      >
                        初期値に戻す
                      </button>
                    </div>

                    <div className="p-4 sm:p-5 space-y-4 sm:space-y-5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                        <div className="bg-gradient-to-br from-emerald-600 to-teal-700 rounded-2xl p-4 text-white shadow-md">
                          <div className="flex flex-wrap items-center justify-between gap-1 text-emerald-100 text-xs font-medium mb-1">
                            <span>推奨 買取上限額（仕入限界）</span>
                            <span className="bg-white/20 px-2 py-0.5 rounded text-[11px] font-bold">
                              {activeCondition} (×{getMultiplier(activeCondition).toFixed(2)})
                            </span>
                          </div>
                          <div className="text-3xl sm:text-4xl font-extrabold tracking-tight my-1">
                            ¥{maxBuyPrice.toLocaleString()}
                          </div>
                          <div className="text-[11px] text-emerald-100/90 flex items-center justify-between gap-1">
                            <span>※100円未満切り捨て</span>
                            {conditionAdjustedInfo && (
                              <span className="bg-black/25 px-2 py-0.5 rounded text-[10px] text-emerald-200">
                                掛け率 ×{conditionAdjustedInfo.multiplier.toFixed(2)} 反映済
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="bg-slate-900 rounded-2xl p-4 text-white shadow-md flex flex-col justify-between">
                          <div>
                            <div className="flex items-center justify-between text-slate-400 text-xs font-medium mb-1">
                              <span>見込み粗利額（手残り利益）</span>
                              <span className="text-emerald-400 font-bold">
                                粗利率 {actualMarginPercent}%
                              </span>
                            </div>
                            <div className="text-2xl sm:text-3xl font-extrabold text-emerald-400 tracking-tight my-1">
                              +¥{actualExpectedProfit.toLocaleString()}
                            </div>
                          </div>
                          <div className="text-[11px] text-slate-400 flex justify-between pt-2 border-t border-slate-800">
                            <span>販売手数料: -¥{feeAmount.toLocaleString()}</span>
                            <span>送料・梱包: -¥{simShippingCost.toLocaleString()}</span>
                          </div>
                        </div>
                      </div>

                      {/* コンディション選択＆掛け率調整パネル */}
                      <div className="bg-slate-50 rounded-2xl p-3.5 sm:p-4 border border-slate-200/90 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                            <Sliders className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span>状態選択 ＆ 掛け率調整</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowMultiplierDrawer((prev) => !prev)}
                            className={`text-[11px] font-bold px-2.5 py-1.5 rounded-lg border transition-colors flex items-center gap-1 ${
                              showMultiplierDrawer
                                ? 'bg-slate-800 text-white border-slate-800'
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                            }`}
                          >
                            <span>{showMultiplierDrawer ? '全6段階を閉じる' : '全6段階の掛け率編集'}</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                          {CONDITION_TIERS.map((tier) => {
                            const isActive = activeCondition === tier.id;
                            const currentMult = getMultiplier(tier.id);
                            return (
                              <button
                                key={tier.id}
                                type="button"
                                onClick={() => handleResultConditionChange(tier.id)}
                                className={`min-h-[48px] py-2 px-2 rounded-xl border text-center transition-all flex flex-col items-center justify-center active:scale-[0.98] ${
                                  isActive
                                    ? tier.activeBtnClass
                                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                                }`}
                              >
                                <span className="text-xs font-bold leading-tight">{tier.label}</span>
                                <span
                                  className={`text-[11px] font-mono font-semibold mt-0.5 ${
                                    isActive ? 'text-white/95' : 'text-slate-500'
                                  }`}
                                >
                                  ×{currentMult.toFixed(2)}
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        <div className="bg-white rounded-xl p-3 border border-slate-200/80 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="text-xs font-bold text-slate-700">
                              「<span className="text-emerald-700">{activeCondition}</span>」の掛け率
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  handleMultiplierChange(
                                    activeCondition,
                                    getMultiplier(activeCondition) - 0.05
                                  )
                                }
                                className="w-9 h-9 rounded-lg bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-800 font-extrabold text-base flex items-center justify-center border border-slate-300"
                              >
                                -
                              </button>
                              <div className="relative flex items-center">
                                <span className="text-xs font-bold text-slate-400 mr-1">×</span>
                                <input
                                  type="number"
                                  step="0.05"
                                  min="0.05"
                                  max="3.00"
                                  value={getMultiplier(activeCondition)}
                                  onChange={(e) =>
                                    handleMultiplierChange(activeCondition, e.target.value)
                                  }
                                  className="w-16 h-9 text-center font-mono font-extrabold text-sm text-slate-900 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-500"
                                />
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  handleMultiplierChange(
                                    activeCondition,
                                    getMultiplier(activeCondition) + 0.05
                                  )
                                }
                                className="w-9 h-9 rounded-lg bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-800 font-extrabold text-base flex items-center justify-center border border-slate-300"
                              >
                                +
                              </button>
                            </div>
                          </div>

                          <div className="pt-0.5">
                            <input
                              type="range"
                              min="0.1"
                              max="2.0"
                              step="0.05"
                              value={Math.min(2.0, Math.max(0.1, getMultiplier(activeCondition)))}
                              onChange={(e) =>
                                handleMultiplierChange(activeCondition, e.target.value)
                              }
                              className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-emerald-600"
                            />
                            <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                              <span>×0.10（大幅減額）</span>
                              <span>×1.00（中古基準）</span>
                              <span>×2.00（プレミア）</span>
                            </div>
                          </div>
                        </div>

                        {showMultiplierDrawer && (
                          <div className="bg-white rounded-xl p-3 border border-slate-200 space-y-2">
                            <div className="flex items-center justify-between text-[11px] text-slate-500 pb-1 border-b border-slate-100">
                              <span>各ランクの掛け率を一括調整（タップで選択切替）</span>
                              <button
                                type="button"
                                onClick={() => {
                                  const resetMap = {
                                    ...DEFAULT_CONDITION_MULTIPLIERS,
                                    ...(settings.conditionMultipliers || {}),
                                  };
                                  setConditionMultipliers(resetMap);
                                  const mult = getMultiplier(activeCondition, resetMap);
                                  setSimSellPrice(
                                    Math.max(100, Math.round((baseStandardPrice * mult) / 100) * 100)
                                  );
                                }}
                                className="text-emerald-700 font-bold underline"
                              >
                                標準に戻す
                              </button>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {CONDITION_TIERS.map((tier) => {
                                const mult = getMultiplier(tier.id);
                                const isCurrent = activeCondition === tier.id;
                                return (
                                  <div
                                    key={tier.id}
                                    onClick={() => handleResultConditionChange(tier.id)}
                                    className={`flex items-center justify-between p-2 rounded-lg border cursor-pointer ${
                                      isCurrent
                                        ? 'border-emerald-500 bg-emerald-50/50'
                                        : 'border-slate-200 bg-slate-50/60'
                                    }`}
                                  >
                                    <span
                                      className={`text-[11px] font-bold px-2 py-0.5 rounded border ${tier.badgeClass}`}
                                    >
                                      {tier.label}
                                    </span>
                                    <div
                                      onClick={(e) => e.stopPropagation()}
                                      className="flex items-center gap-1"
                                    >
                                      <button
                                        type="button"
                                        onClick={() => handleMultiplierChange(tier.id, mult - 0.05)}
                                        className="w-7 h-7 rounded bg-white border border-slate-300 text-xs font-bold text-slate-700"
                                      >
                                        -
                                      </button>
                                      <span className="w-12 text-center font-mono text-xs font-bold text-slate-800">
                                        ×{mult.toFixed(2)}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => handleMultiplierChange(tier.id, mult + 0.05)}
                                        className="w-7 h-7 rounded bg-white border border-slate-300 text-xs font-bold text-slate-700"
                                      >
                                        +
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* 想定販売価格スライダー＆数値調整 */}
                      <div className="space-y-3 pt-1">
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <label className="text-xs font-bold text-slate-700">
                              想定販売価格（出品予定額）
                            </label>
                            <div className="relative w-36">
                              <span className="absolute left-3 top-2 text-xs text-slate-400">
                                ¥
                              </span>
                              <input
                                type="number"
                                step="500"
                                min="0"
                                value={simSellPrice}
                                onChange={(e) => {
                                  const nextPrice = Math.max(0, Number(e.target.value));
                                  setSimSellPrice(nextPrice);
                                  const curMult = getMultiplier(activeCondition);
                                  if (curMult > 0) {
                                    setBaseStandardPrice(Math.round(nextPrice / curMult));
                                  }
                                }}
                                className="w-full pl-7 pr-3 py-1.5 text-right font-bold text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-500"
                              />
                            </div>
                          </div>
                          <input
                            type="range"
                            min={Math.max(500, Math.round((analysisResult.priceMin || 1000) * 0.3))}
                            max={Math.max(10000, Math.round((analysisResult.priceMax || 50000) * 1.4))}
                            step="500"
                            value={simSellPrice}
                            onChange={(e) => {
                              const nextPrice = Number(e.target.value);
                              setSimSellPrice(nextPrice);
                              const curMult = getMultiplier(activeCondition);
                              if (curMult > 0) {
                                setBaseStandardPrice(Math.round(nextPrice / curMult));
                              }
                            }}
                            className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-emerald-600"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                          <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80 flex sm:block items-center justify-between">
                            <label className="text-xs sm:text-[11px] font-bold text-slate-600">
                              目標粗利率 (%)
                            </label>
                            <div className="flex items-center gap-1 sm:mt-1">
                              <input
                                type="number"
                                min="0"
                                max="80"
                                value={simMarginRate}
                                onChange={(e) =>
                                  setSimMarginRate(Math.max(0, Math.min(80, Number(e.target.value))))
                                }
                                className="w-20 sm:w-full h-9 text-right sm:text-left bg-white border border-slate-300 rounded-lg px-2.5 text-sm font-bold text-slate-900"
                              />
                              <span className="text-xs font-bold text-slate-500">%</span>
                            </div>
                          </div>

                          <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80 flex sm:block items-center justify-between">
                            <label className="text-xs sm:text-[11px] font-bold text-slate-600">
                              販売手数料 (%)
                            </label>
                            <div className="flex items-center gap-1 sm:mt-1">
                              <input
                                type="number"
                                min="0"
                                max="50"
                                step="0.1"
                                value={simFeeRate}
                                onChange={(e) =>
                                  setSimFeeRate(Math.max(0, Math.min(50, Number(e.target.value))))
                                }
                                className="w-20 sm:w-full h-9 text-right sm:text-left bg-white border border-slate-300 rounded-lg px-2.5 text-sm font-bold text-slate-900"
                              />
                              <span className="text-xs font-bold text-slate-500">%</span>
                            </div>
                          </div>

                          <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80 flex sm:block items-center justify-between">
                            <label className="text-xs sm:text-[11px] font-bold text-slate-600">
                              送料・梱包費 (円)
                            </label>
                            <div className="flex items-center gap-1 sm:mt-1">
                              <input
                                type="number"
                                min="0"
                                step="100"
                                value={simShippingCost}
                                onChange={(e) =>
                                  setSimShippingCost(Math.max(0, Number(e.target.value)))
                                }
                                className="w-24 sm:w-full h-9 text-right sm:text-left bg-white border border-slate-300 rounded-lg px-2.5 text-sm font-bold text-slate-900"
                              />
                              <span className="text-xs font-bold text-slate-500">円</span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* 古物台帳登録＆本人確認（売主情報）セクション */}
                      <div className="pt-2 space-y-3 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => setShowSellerFormInAssess((prev) => !prev)}
                          className={`w-full py-2.5 px-3.5 rounded-xl border text-xs font-bold flex items-center justify-between transition-all ${
                            showSellerFormInAssess || sellerInfo.sellerName || sellerInfo.idImage
                              ? 'bg-emerald-50/80 border-emerald-300 text-emerald-900'
                              : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <UserCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span>
                              相手方（売主）の住所・本人確認書類を記録する（古物台帳対応）
                            </span>
                          </span>
                          <span className="text-[11px] px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600 shrink-0">
                            {showSellerFormInAssess ? '閉じる ▲' : '入力を開く ▼'}
                          </span>
                        </button>

                        {showSellerFormInAssess && (
                          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200/90 space-y-3 text-xs">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-slate-800">
                                古物営業法 台帳記載事項（任意・後から台帳でも編集可）
                              </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                              <div className="sm:col-span-2">
                                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                  相手方氏名
                                </label>
                                <input
                                  type="text"
                                  placeholder="例：山田 太郎"
                                  value={sellerInfo.sellerName}
                                  onChange={(e) =>
                                    setSellerInfo((prev) => ({
                                      ...prev,
                                      sellerName: e.target.value,
                                    }))
                                  }
                                  className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-emerald-500"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                  年齢
                                </label>
                                <input
                                  type="number"
                                  placeholder="例：35"
                                  value={sellerInfo.sellerAge}
                                  onChange={(e) =>
                                    setSellerInfo((prev) => ({
                                      ...prev,
                                      sellerAge: e.target.value,
                                    }))
                                  }
                                  className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-emerald-500"
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <div>
                                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                  職業
                                </label>
                                <input
                                  type="text"
                                  placeholder="例：会社員、自営業"
                                  value={sellerInfo.sellerOccupation}
                                  onChange={(e) =>
                                    setSellerInfo((prev) => ({
                                      ...prev,
                                      sellerOccupation: e.target.value,
                                    }))
                                  }
                                  className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-emerald-500"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                  本人確認書類の種類
                                </label>
                                <select
                                  value={sellerInfo.idType}
                                  onChange={(e) =>
                                    setSellerInfo((prev) => ({ ...prev, idType: e.target.value }))
                                  }
                                  className="w-full h-9 px-2.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-900 focus:outline-none focus:border-emerald-500"
                                >
                                  {ID_VERIFICATION_METHODS.map((m) => (
                                    <option key={m} value={m}>
                                      {m}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>

                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                住所（現住所）
                              </label>
                              <input
                                type="text"
                                placeholder="例：北海道苫小牧市表町1-1-1"
                                value={sellerInfo.sellerAddress}
                                onChange={(e) =>
                                  setSellerInfo((prev) => ({
                                    ...prev,
                                    sellerAddress: e.target.value,
                                  }))
                                }
                                className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-emerald-500"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                証明書番号・交付機関メモ（任意）
                              </label>
                              <input
                                type="text"
                                placeholder="例：第1234567890号 / 公安委員会"
                                value={sellerInfo.idNumber}
                                onChange={(e) =>
                                  setSellerInfo((prev) => ({ ...prev, idNumber: e.target.value }))
                                }
                                className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-emerald-500"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                本人確認書類の写真（カメラ撮影・画像保存）
                              </label>
                              <input
                                ref={idFileInputRef}
                                type="file"
                                accept="image/*"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) {
                                    processIdDocumentFile(file, (url) =>
                                      setSellerInfo((prev) => ({ ...prev, idImage: url }))
                                    );
                                  }
                                }}
                                className="hidden"
                              />
                              {!sellerInfo.idImage ? (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const ok = await handleCaptureIdDocument((url) =>
                                      setSellerInfo((prev) => ({ ...prev, idImage: url }))
                                    );
                                    if (!ok) idFileInputRef.current?.click();
                                  }}
                                  className="w-full py-3 px-3 bg-white border-2 border-dashed border-slate-300 hover:border-emerald-500 rounded-xl flex items-center justify-center gap-2 text-slate-700 font-bold transition-all"
                                >
                                  <Camera className="w-4 h-4 text-emerald-600" />
                                  <span>タップして身分証を撮影 / 画像選択</span>
                                </button>
                              ) : (
                                <div className="relative rounded-xl overflow-hidden bg-slate-900 border border-slate-300">
                                  <img
                                    src={sellerInfo.idImage}
                                    alt="本人確認書類プレビュー"
                                    className="w-full h-36 object-contain"
                                  />
                                  <div className="absolute bottom-2 right-2 flex gap-1.5">
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        const ok = await handleCaptureIdDocument((url) =>
                                          setSellerInfo((prev) => ({ ...prev, idImage: url }))
                                        );
                                        if (!ok) idFileInputRef.current?.click();
                                      }}
                                      className="px-2.5 py-1 rounded-lg bg-slate-900/90 text-white text-[11px] font-bold border border-white/20"
                                    >
                                      撮り直す
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setSellerInfo((prev) => ({ ...prev, idImage: null }))
                                      }
                                      className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold"
                                    >
                                      削除
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={handleSaveToLedger}
                          className="w-full py-3.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm shadow-md flex items-center justify-center gap-2 transition-all active:scale-[0.99]"
                        >
                          <FileText className="w-4 h-4 text-emerald-400" />
                          査定結果を保存（古物台帳へ登録）
                        </button>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* ============================================================
            TAB 2: 査定履歴・古物台帳画面
           ============================================================ */}
        {activeTab === 'history' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm">
                <div className="text-xs text-slate-500 font-medium">累計査定件数</div>
                <div className="text-2xl font-extrabold text-slate-900 mt-1">
                  {ledgerItems.length} <span className="text-xs font-normal text-slate-500">件</span>
                </div>
              </div>
              <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm">
                <div className="text-xs text-slate-500 font-medium">買取成約 仕入総額</div>
                <div className="text-2xl font-extrabold text-slate-900 mt-1">
                  ¥{totalBuyAmount.toLocaleString()}
                </div>
              </div>
              <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm">
                <div className="text-xs text-slate-500 font-medium">成約分 見込み粗利合計</div>
                <div className="text-2xl font-extrabold text-emerald-600 mt-1">
                  +¥{totalExpectedProfit.toLocaleString()}
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm flex flex-col gap-3">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
                  <div className="relative flex-1 max-w-md">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      placeholder="商品名・ブランド・型番・売主氏名・住所で検索..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                    {['ALL', '査定済', '買取成約', '見送り'].map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStatusFilter(st)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                          statusFilter === st
                            ? 'bg-white text-slate-900 font-bold shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {st === 'ALL' ? 'すべて' : st}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition-all"
                >
                  <Download className="w-4 h-4" />
                  古物台帳CSV出力
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
                <span className="text-[11px] font-bold text-slate-500 mr-1">状態絞り込み:</span>
                <button
                  type="button"
                  onClick={() => setConditionFilter('ALL')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all ${
                    conditionFilter === 'ALL'
                      ? 'bg-slate-800 text-white border-slate-800'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  全状態
                </button>
                {CONDITION_TIERS.map((tier) => (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => setConditionFilter(tier.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all ${
                      conditionFilter === tier.id
                        ? tier.activeBtnClass
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {tier.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredLedger.length === 0 ? (
              <div className="bg-white rounded-2xl p-12 text-center border border-slate-200/80">
                <p className="text-sm font-bold text-slate-700">該当する査定履歴がありません</p>
                <p className="text-xs text-slate-400 mt-1">
                  「AI新規査定」タブで商品を査定し、結果を保存するとここに蓄積されます。
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredLedger.map((item) => {
                  const normalizedCond = normalizeConditionLabel(
                    item.conditionLabel || item.conditionRank
                  );
                  const tierInfo =
                    CONDITION_TIERS.find((t) => t.id === normalizedCond) || CONDITION_TIERS[2];
                  return (
                    <div
                      key={item.id}
                      className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-3.5 flex-1 min-w-0">
                        {item.thumbnail ? (
                          <img
                            src={item.thumbnail}
                            alt={item.itemName}
                            className="w-16 h-16 rounded-xl object-cover bg-slate-100 border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-16 h-16 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400 shrink-0">
                            <ImageIcon className="w-6 h-6" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                            <span className="font-mono font-bold text-slate-700">{item.id}</span>
                            <span>•</span>
                            <span>{item.createdAt}</span>
                            <span>•</span>
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                              {item.genre}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded font-bold border ${tierInfo.badgeClass}`}
                            >
                              {tierInfo.label}
                              {item.conditionMultiplier
                                ? ` (×${Number(item.conditionMultiplier).toFixed(2)})`
                                : ''}
                            </span>
                          </div>
                          <h3 className="text-sm font-bold text-slate-900 mt-1 truncate">
                            {item.brand} / {item.itemName}
                          </h3>
                          <div className="text-xs text-slate-500 mt-0.5">
                            型番: <span className="font-mono">{item.modelNumber}</span>
                          </div>

                          <div className="mt-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="space-y-0.5 min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-700">
                                <span className="inline-flex items-center gap-1 font-bold">
                                  <UserCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                  {item.sellerName ? (
                                    <>
                                      {item.sellerName}
                                      {item.sellerAge ? ` (${item.sellerAge}歳)` : ''}
                                    </>
                                  ) : (
                                    <span className="text-slate-400 font-normal">
                                      相手方氏名: 未登録
                                    </span>
                                  )}
                                </span>
                                {item.sellerOccupation && (
                                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                                    <Briefcase className="w-3 h-3" />
                                    {item.sellerOccupation}
                                  </span>
                                )}
                                {item.idType && (
                                  <span className="inline-flex items-center gap-1 text-[11px] px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600">
                                    <CreditCard className="w-3 h-3 text-slate-400" />
                                    {item.idType}
                                  </span>
                                )}
                              </div>
                              {item.sellerAddress && (
                                <div className="text-[11px] text-slate-500 flex items-center gap-1 truncate">
                                  <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                                  <span className="truncate">{item.sellerAddress}</span>
                                </div>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {item.idImage && (
                                <button
                                  type="button"
                                  onClick={() => setPreviewIdImageModal(item)}
                                  className="px-2.5 py-1.5 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-800 text-[11px] font-bold flex items-center gap-1 transition-colors"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>身分証画像</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setEditingLedgerSeller({ ...item })}
                                className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-[11px] font-bold flex items-center gap-1 transition-colors"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span>{item.sellerName || item.idImage ? '本人確認編集' : '売主・身分証登録'}</span>
                              </button>
                            </div>
                          </div>

                          <input
                            type="text"
                            placeholder="メモを入力（例：シリアルNo、付属品完備、取引経緯など...）"
                            value={item.memo || ''}
                            onChange={(e) => handleUpdateLedgerMemo(item.id, e.target.value)}
                            className="mt-2 w-full max-w-lg text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-slate-700 focus:outline-none focus:border-emerald-500"
                          />
                        </div>
                      </div>

                      <div className="w-full md:w-auto flex flex-wrap md:flex-nowrap items-center justify-between md:justify-end gap-4 pt-3 md:pt-0 border-t md:border-t-0 border-slate-100">
                        <div className="text-left md:text-right">
                          <div className="text-[10px] text-slate-400">
                            想定売価: ¥{(item.estimatedSellPrice || 0).toLocaleString()}
                          </div>
                          <div className="text-sm font-extrabold text-emerald-700">
                            上限: ¥{(item.maxBuyPrice || 0).toLocaleString()}
                          </div>
                          <div className="text-[11px] font-semibold text-slate-600">
                            粗利: +¥{(item.expectedProfit || 0).toLocaleString()} ({item.marginRate}%)
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <select
                            value={item.status}
                            onChange={(e) => handleUpdateLedgerStatus(item.id, e.target.value)}
                            className={`text-xs font-bold px-2.5 py-1.5 rounded-lg border focus:outline-none ${
                              item.status === '買取成約'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                : item.status === '見送り'
                                ? 'bg-slate-100 text-slate-600 border-slate-300'
                                : 'bg-blue-50 text-blue-800 border-blue-300'
                            }`}
                          >
                            <option value="査定済">査定済</option>
                            <option value="買取成約">買取成約</option>
                            <option value="見送り">見送り</option>
                          </select>

                          <button
                            type="button"
                            onClick={() => handleDeleteLedgerItem(item.id)}
                            title="削除"
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ============================================================
            TAB 3: 利益計算・設定画面（Gemini APIキー＆モデル設定を含む）
           ============================================================ */}
        {activeTab === 'settings' && (
          <div className="max-w-2xl mx-auto space-y-5">
            {/* 1. Gemini APIキー＆使用モデル設定カード */}
            <div className="bg-white rounded-2xl p-6 border-2 border-emerald-500/40 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Key className="w-5 h-5 text-emerald-600" />
                  Gemini APIキー・モデル設定（AI査定用）
                </h2>
                {userApiKey.trim().length > 10 ? (
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                    設定済み
                  </span>
                ) : (
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                    未設定
                  </span>
                )}
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                Google AI Studio で発行した <strong>Gemini APIキー（AQ. または AIza... で始まるキー）</strong> を貼り付けてください。一度保存するとスマホ端末内に記憶されます。
              </p>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  placeholder="AQ.Ab8... または AIzaSy..."
                  value={userApiKey}
                  onChange={(e) => handleSaveApiKey(e.target.value)}
                  className="flex-1 h-11 px-3.5 bg-slate-50 border border-slate-300 rounded-xl font-mono text-xs text-slate-900 focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="button"
                  onClick={() => {
                    handleSaveApiKey(userApiKey);
                    handleSaveModel(userModel);
                    showToast('Gemini APIキーとモデル設定を端末に保存しました');
                  }}
                  className="h-11 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shrink-0"
                >
                  保存する
                </button>
              </div>

              {/* 使用AIモデル切り替え（再ビルド不要で変更可能） */}
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800">
                    使用する Gemini モデル名
                  </label>
                  <span className="text-[10px] text-slate-400">
                    標準: {DEFAULT_GEMINI_MODEL}
                  </span>
                </div>
                <input
                  type="text"
                  placeholder="gemini-3.5-flash-lite"
                  value={userModel}
                  onChange={(e) => handleSaveModel(e.target.value)}
                  className="w-full h-10 px-3 bg-slate-50 border border-slate-300 rounded-xl font-mono text-xs text-slate-900 focus:outline-none focus:border-emerald-500"
                />
                <div className="flex flex-wrap gap-1.5">
                  {['gemini-3.5-flash-lite', 'gemini-3-flash-preview', 'gemini-2.5-pro'].map(
                    (presetModel) => (
                      <button
                        key={presetModel}
                        type="button"
                        onClick={() => {
                          handleSaveModel(presetModel);
                          showToast(`モデルを「${presetModel}」に切り替えました`);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border transition-all ${
                          userModel === presetModel
                            ? 'bg-slate-900 text-white border-slate-900 font-bold'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {presetModel}
                      </button>
                    )
                  )}
                </div>
              </div>
            </div>

            {/* 2. 買取計算のデフォルト設定カード */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm space-y-6">
              <div className="border-b border-slate-100 pb-4">
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Store className="w-5 h-5 text-emerald-600" />
                  買取計算のデフォルト設定
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  ここで設定した利益率や販売手数料が、AI査定時の「推奨買取上限額」の基準値になります。
                </p>
              </div>

              <div className="space-y-5">
                <div>
                  <label className="block text-sm font-bold text-slate-800 mb-1 flex items-center gap-2">
                    <Percent className="w-4 h-4 text-emerald-600" />
                    目標粗利率（%）
                  </label>
                  <p className="text-xs text-slate-500 mb-3">
                    初心者〜中級者の古物ビジネスでは、相場変動リスクに備えて <strong>25%〜35%</strong> の設定が推奨されます。
                  </p>
                  <div className="flex items-center gap-4">
                    <input
                      type="range"
                      min="10"
                      max="60"
                      step="1"
                      value={settings.defaultMarginRate}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        updateSettingsAndSave((prev) => ({ ...prev, defaultMarginRate: val }));
                        setSimMarginRate(val);
                      }}
                      className="flex-1 accent-emerald-600"
                    />
                    <span className="w-16 text-center font-extrabold text-base bg-emerald-50 text-emerald-800 border border-emerald-200 py-1.5 rounded-xl">
                      {settings.defaultMarginRate}%
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-bold text-slate-800 mb-1">
                    主な販売チャネル（販売手数料プリセット）
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
                    {SALES_PLATFORMS.map((pf) => {
                      const active = settings.platformId === pf.id;
                      return (
                        <button
                          key={pf.id}
                          type="button"
                          onClick={() => {
                            updateSettingsAndSave((prev) => ({
                              ...prev,
                              platformId: pf.id,
                              defaultFeeRate: pf.feeRate,
                            }));
                            setSimFeeRate(pf.feeRate);
                          }}
                          className={`text-left p-3 rounded-xl border text-xs transition-all flex items-center justify-between ${
                            active
                              ? 'border-emerald-500 bg-emerald-50/70 font-bold text-emerald-950'
                              : 'border-slate-200 hover:border-slate-300 text-slate-700'
                          }`}
                        >
                          <span>{pf.name}</span>
                          {active && <ChevronRight className="w-4 h-4 text-emerald-600" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pb-6 border-b border-slate-100">
                  <label className="block text-sm font-bold text-slate-800 mb-1 flex items-center gap-2">
                    <Truck className="w-4 h-4 text-amber-600" />
                    デフォルト送料・梱包資材費（円）
                  </label>
                  <div className="flex flex-wrap items-center gap-3 mt-2">
                    <div className="relative flex-1 min-w-[160px] max-w-xs">
                      <span className="absolute left-3 top-2.5 text-sm text-slate-400">¥</span>
                      <input
                        type="number"
                        min="0"
                        step="100"
                        value={settings.defaultShippingCost}
                        onChange={(e) => {
                          const val = Math.max(0, Number(e.target.value));
                          updateSettingsAndSave((prev) => ({ ...prev, defaultShippingCost: val }));
                          setSimShippingCost(val);
                        }}
                        className="w-full pl-8 pr-4 py-2 bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-900 text-sm focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {[210, 750, 1000, 1500].map((presetCost) => (
                        <button
                          key={presetCost}
                          type="button"
                          onClick={() => {
                            updateSettingsAndSave((prev) => ({
                              ...prev,
                              defaultShippingCost: presetCost,
                            }));
                            setSimShippingCost(presetCost);
                          }}
                          className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700"
                        >
                          ¥{presetCost}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-sm font-bold text-slate-800 flex items-center gap-2">
                      <Sliders className="w-4 h-4 text-emerald-600" />
                      コンディション別 標準掛け率（相場係数）
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        updateSettingsAndSave((prev) => ({
                          ...prev,
                          conditionMultipliers: { ...DEFAULT_CONDITION_MULTIPLIERS },
                        }));
                        setConditionMultipliers({ ...DEFAULT_CONDITION_MULTIPLIERS });
                        showToast('掛け率を初期標準値にリセットしました');
                      }}
                      className="text-xs text-blue-600 font-bold underline"
                    >
                      標準値に戻す
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-2">
                    {CONDITION_TIERS.map((tier) => {
                      const currentVal =
                        settings.conditionMultipliers?.[tier.id] ?? tier.multiplier;
                      return (
                        <div
                          key={tier.id}
                          className="flex items-center justify-between bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-200"
                        >
                          <div>
                            <span
                              className={`inline-block px-2 py-0.5 rounded text-xs font-bold border ${tier.badgeClass}`}
                            >
                              {tier.label}
                            </span>
                            <span className="block text-[11px] text-slate-400 mt-0.5">
                              {tier.shortDesc}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                const next = Math.max(
                                  0.05,
                                  Math.round((currentVal - 0.05) * 100) / 100
                                );
                                updateSettingsAndSave((prev) => ({
                                  ...prev,
                                  conditionMultipliers: {
                                    ...(prev.conditionMultipliers || DEFAULT_CONDITION_MULTIPLIERS),
                                    [tier.id]: next,
                                  },
                                }));
                                setConditionMultipliers((prev) => ({ ...prev, [tier.id]: next }));
                              }}
                              className="w-8 h-8 rounded-lg bg-white border border-slate-300 font-bold text-slate-700"
                            >
                              -
                            </button>
                            <span className="w-14 text-center font-mono font-extrabold text-sm text-slate-900">
                              ×{currentVal.toFixed(2)}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                const next = Math.min(
                                  3.0,
                                  Math.round((currentVal + 0.05) * 100) / 100
                                );
                                updateSettingsAndSave((prev) => ({
                                  ...prev,
                                  conditionMultipliers: {
                                    ...(prev.conditionMultipliers || DEFAULT_CONDITION_MULTIPLIERS),
                                    [tier.id]: next,
                                  },
                                }));
                                setConditionMultipliers((prev) => ({ ...prev, [tier.id]: next }));
                              }}
                              className="w-8 h-8 rounded-lg bg-white border border-slate-300 font-bold text-slate-700"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                <span className="text-xs text-emerald-700 font-medium flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" /> 設定は端末に自動保存されます
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('assess');
                    showToast('設定を反映しました');
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
                >
                  査定画面へ戻る
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

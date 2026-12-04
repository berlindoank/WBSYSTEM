export type TransactionType = 'Penerimaan' | 'Pengiriman';

export type TicketStatus = 'Timbang 1' | 'Selesai' | 'Dibatalkan';

export type CommodityCategory =
  | 'Sawit'
  | 'CPO & Turunan'
  | 'Karet'
  | 'Tambang'
  | 'Kayu'
  | 'Kertas'
  | 'Batu & Pasir'
  | 'Lainnya';

export interface CompanyProfile {
  id: string;
  name: string;
  unitName: string;
  address: string;
  phone: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CommodityConfig {
  id: string;
  name: string;
  category: CommodityCategory;
  unitLabel: string;
  supportsFruitGrading: boolean;
  supportsCpoContract: boolean;
  defaultPriceRp: number;
  defaultDeductionPercent: number;
  defaultGradeOptions: string[];
  active: boolean;
}

export type RubberCalcMode = 'DRY_BASIS' | 'WET_BASIS';

export type RubberQcStatus = 'Lulus' | 'Bersyarat' | 'Ditolak';

export type RubberFormType =
  | 'Slab Kebun'
  | 'Lump Mangkok'
  | 'Cup Lump'
  | 'Sheet / Angin (USS/RSS)'
  | 'Lateks Cair'
  | 'Crumb Rubber (SIR 10/20)';

export interface RubberGrading {
  rubberForm: string;
  calcMode: RubberCalcMode;
  sampleWetGram: number;
  sampleDryGram: number;
  drcPercent: number;
  targetDrcPercent: number;
  waterDeductionPercent: number;
  contaminantWoodPercent: number;
  contaminantSoilPercent: number;
  penaltyKg: number;
  wetNetKg: number;
  dryWeightKg: number;
  qcStatus: RubberQcStatus;
  qcInspector: string;
  gradingBay: string;
  drcNotes: string;
}

export interface FruitGrading {
  airHujanPercent: number;
  sampahTangkaiPercent: number;
  pasirLumpurPercent: number;
  buahMentahJanjang: number;
  buahMentahPercent: number;
  buahMengkalJanjang: number;
  buahMengkalPercent: number;
  buahBusukJanjang: number;
  buahBusukPercent: number;
  tangkaiPanjangJanjang: number;
  tangkaiPanjangPercent: number;
  potonganLainPercent: number;
  potonganTetapKg: number;
  totalJanjang: number;
  bjrKg: number;
  keteranganSortasi: string;
}

export interface CpoContract {
  id: string;
  contractNumber: string;
  buyerName: string;
  transporterName: string;
  commodityName: string;
  quotaKg: number;
  pricePerKg: number;
  transportRatePerKg: number;
  tolerancePercent: number;
  validFrom: string;
  validUntil: string;
  status: 'Aktif' | 'Selesai' | 'Draft';
  notes: string;
  createdAt: string;
}

export interface CpoDeliveryOrder {
  id: string;
  doNumber: string;
  contractId: string;
  contractNumber: string;
  transporterName: string;
  destinationName: string;
  allocatedKg: number;
  ffaTargetMax: number;
  moistureTargetMax: number;
  impuritiesTargetMax: number;
  issueDate: string;
  dueDate: string;
  status: 'Berjalan' | 'Terpenuhi' | 'Ditutup';
  notes: string;
  createdAt: string;
}

export interface WeighTicket {
  id: string;
  ticketNumber: string;
  transactionType: TransactionType;
  status: TicketStatus;
  commodityId: string;
  commodityName: string;
  commodityCategory: CommodityCategory;
  gradeOrVariety: string;

  // Data Kendaraan, Asal & Supir
  plateNumber: string;
  vehicleType: string;
  origin: string;
  destinationOrPartner: string;
  driverName: string;
  driverPhone: string;
  driverLicense: string;
  transporterCompany: string;
  suratJalanNumber: string;

  // Data Timbang
  weighInAt: string;
  weighOutAt: string | null;
  firstWeightKg: number;
  secondWeightKg: number | null;
  brutoKg: number;
  taraKg: number;
  nettoAwalKg: number;

  // Potongan Buah / Mutu
  totalDeductionPercent: number;
  totalDeductionKg: number;
  nettoBersihKg: number;
  fruitGrading: FruitGrading;
  rubberGrading?: RubberGrading | null;

  // Nilai Transaksi
  unitPriceRp: number;
  totalValueRp: number;

  // Kontrak & DO CPO
  contractId: string | null;
  contractNumber: string;
  doId: string | null;
  doNumber: string;
  sealTopNumber: string;
  sealBottomNumber: string;
  loadingTempC: number | null;
  ffaPercent: number | null;
  moisturePercent: number | null;
  impuritiesPercent: number | null;
  destinationWeightKg: number | null;

  companyId: string | null;
  companyName: string;
  companyAddress: string;
  companyPhone: string;

  operatorName: string;
  lastEditedBy?: string;
  editReason?: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type UserRole = 'superuser' | 'supervisor' | 'operator';

export interface UserPermissions {
  canWeighGeneral: boolean;
  canWeighRubber: boolean;
  canProcessQueue: boolean;
  canViewReports: boolean;
  canExportReports: boolean;
  canEditCompletedTickets: boolean;
  canAccessMaster: boolean;
  canAccessTools: boolean;
}

export interface AppUser {
  id: string;
  username: string;
  fullName: string;
  role: UserRole;
  permissions: UserPermissions;
  active: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type ScaleOperationMode = 'default' | 'simulation' | 'numeric';

export interface AuthStatus {
  hasSuperUser: boolean;
  envPasscodeConfigured: boolean;
  scaleMode?: ScaleOperationMode;
}

export type BusinessPresetId =
  | 'multi'
  | 'sawit_cpo'
  | 'karet'
  | 'tambang_material'
  | 'kayu_kertas'
  | 'custom';

export interface AppSettings {
  id: string;
  businessPreset: BusinessPresetId;
  defaultCommodityId: string;
  defaultWeighMode: 'timbang1' | 'langsung';
  autoOpenReceipt: boolean;
  enableCpoModule: boolean;
  enableRubberModule: boolean;
  defaultOperatorName: string;
  scaleMode: ScaleOperationMode;
  rs232PortLabel: string;
  rs232BaudRate: number;
  rs232DataBits: 7 | 8;
  rs232StopBits: 1 | 2;
  rs232Parity: 'none' | 'even' | 'odd';
  updatedAt: string;
}

export interface AppDatabase {
  companies: CompanyProfile[];
  commodities: CommodityConfig[];
  contracts: CpoContract[];
  deliveryOrders: CpoDeliveryOrder[];
  tickets: WeighTicket[];
  settings: AppSettings;
}


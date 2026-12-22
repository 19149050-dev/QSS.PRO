export const initialUsers = [
  {
    id: 'u-1',
    name: 'NGUYỄN CHÍ BẢO',
    username: '@admin',
    phone: '0901 000 000',
    role: 'ADMIN',
    status: 'Active',
    lastLogin: '08:58:27 8/8/2026',
    ipLogin: '1.54.25.78',
    ipHistory: ['1.54.25.78', '171.234.111.243', '1.54.25.7X'],
    signature: null,
    allowViewFinancials: true
  }
];

const defaultItems = ['BẢ LỚP 1', 'BẢ LỚP 2', 'XẢ NHÁM', 'SƠN LÓT', 'SƠN PHỦ 1', 'SƠN PHỦ 2'];
const tuongCanHoItems = ['BẢ LỚP 1', 'BẢ LỚP 2', 'XẢ NHÁM', 'SƠN LÓT', 'SƠN PHỦ 01', 'SƠN PHỦ 2'];

export const standardBlocksTemplate = [
  {
    blockName: 'BLOCK A',
    groups: [
      { groupName: 'TƯỜNG CĂN HỘ', items: tuongCanHoItems },
      { groupName: 'HÀNH LANG', items: defaultItems },
      { groupName: 'LOGIA (TƯỜNG VÀ TRẦN)', items: defaultItems },
      { groupName: 'MẶT NGOÀI', items: defaultItems },
      { groupName: 'TRẦN THẠCH CAO CĂN HỘ', items: defaultItems },
      { groupName: 'TRẦN THẠCH CAO WC', items: defaultItems },
      { groupName: 'TRẦN BTCT', items: defaultItems },
      { groupName: 'TƯỜNG VÀ TRẦN PKT', items: defaultItems }
    ]
  }
];

const canHoItemsTC = ['XƯƠNG CĂN HỘ', 'TẤM CĂN HỘ', 'XƯƠNG WC', 'TẤM WC'];
const hanhLangItemsTC = ['XƯƠNG HL', 'TẤM HL'];
const sanhTMItemsTC = ['XƯƠNG SẢNH TM', 'TẤM SẢNH TM'];

export const thachCaoBlocksTemplate = [
  {
    blockName: 'BLOCK A',
    groups: [
      { groupName: 'CĂN HỘ', items: canHoItemsTC },
      { groupName: 'HÀNH LANG', items: hanhLangItemsTC }
    ]
  }
];

const buildEmptyItems = (blocks) => {
  const items = {};
  blocks.forEach((block) => {
    block.groups.forEach((group) => {
      group.items.forEach((item) => {
        items[`${block.blockName}_${group.groupName}_${item}`] = '';
      });
    });
  });
  return items;
};

const buildFloorRows = (blocks, floors) =>
  floors.map(({ floor, numApts, sampleItems = {} }) => ({
    floor,
    numApts,
    items: { ...buildEmptyItems(blocks), ...sampleItems }
  }));

const sunhomeFloors = buildFloorRows(standardBlocksTemplate, [
  {
    floor: 'Tầng 12',
    numApts: '12',
    sampleItems: {
      'BLOCK A_TƯỜNG CĂN HỘ_BẢ LỚP 1': 'ĐỢT 1 (6 căn) (Tổ Sơn Nước Minh Phát)',
      'BLOCK A_TƯỜNG CĂN HỘ_BẢ LỚP 2': 'ĐỢT 1 (6 căn) (Tổ Sơn Nước Minh Phát)'
    }
  },
  { floor: 'Tầng 11', numApts: '12' },
  { floor: 'Tầng 10', numApts: '12', sampleItems: { 'BLOCK A_TƯỜNG CĂN HỘ_BẢ LỚP 1': 'Xong 100%' } },
  { floor: 'Tầng 9', numApts: '12' },
  { floor: 'Tầng 8', numApts: '12' }
]);

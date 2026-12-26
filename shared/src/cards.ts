import type { AvatarDef, EmoteDef, TetTrack, ZooCardDef } from './types.js';

export const ZOO_CARDS: ZooCardDef[] = [
  // 5.1. 26 La Dong Vat Thuong
  {
    id: 'chick', order: 1, name: 'Gà Con', kind: 'animal', vp: 1,
    thresholds: { feed: 4, play: 3, train: 3 },
    modelFile: 'animal-chick.glb', fxPreset: 'spark_burst',
  },
  {
    id: 'mouse', order: 2, name: 'Chuột Nhắt', kind: 'animal', vp: 1,
    thresholds: { feed: 3, play: 4, train: 3 },
    modelFile: 'animal-mouse.glb', fxPreset: 'spark_burst',
  },
  {
    id: 'hamster', order: 3, name: 'Hamster', kind: 'animal', vp: 1,
    thresholds: { feed: 4, play: 3, train: 4 },
    modelFile: 'animal-hamster.glb', fxPreset: 'heart_bloom',
  },
  {
    id: 'bunny', order: 4, name: 'Thỏ Trắng', kind: 'animal', vp: 1,
    thresholds: { feed: 3, play: 3, train: 4 },
    modelFile: 'animal-bunny.glb', fxPreset: 'leaf_swirl',
  },
  {
    id: 'bee', order: 5, name: 'Ong Mật', kind: 'animal', vp: 1,
    thresholds: { feed: 4, play: 4, train: 3 },
    modelFile: 'animal-bee.glb', fxPreset: 'feather_gold',
  },
  {
    id: 'crab', order: 6, name: 'Cua Đỏ', kind: 'animal', vp: 1,
    thresholds: { feed: 3, play: 4, train: 4 },
    modelFile: 'animal-crab.glb', fxPreset: 'water_splash',
  },
  {
    id: 'cat', order: 7, name: 'Mèo Tam Thể', kind: 'animal', vp: 2,
    thresholds: { feed: 5, play: 4, train: 5 },
    modelFile: 'animal-cat.glb', fxPreset: 'heart_bloom',
  },
  {
    id: 'dog', order: 8, name: 'Cún Shiba', kind: 'animal', vp: 2,
    thresholds: { feed: 5, play: 5, train: 4 },
    modelFile: 'animal-dog.glb', fxPreset: 'heart_bloom',
  },
  {
    id: 'pig', order: 9, name: 'Heo Hồng', kind: 'animal', vp: 2,
    thresholds: { feed: 4, play: 5, train: 5 },
    modelFile: 'animal-pig.glb', fxPreset: 'spark_burst',
  },
  {
    id: 'mallard', order: 10, name: 'Vịt Cổ Xanh', kind: 'animal', vp: 2,
    thresholds: { feed: 5, play: 4, train: 6 },
    modelFile: 'animal-mallard.glb', fxPreset: 'water_splash',
  },
  {
    id: 'squirrel', order: 11, name: 'Sóc Nâu', kind: 'animal', vp: 2,
    thresholds: { feed: 6, play: 4, train: 5 },
    modelFile: 'animal-squirrel.glb', fxPreset: 'leaf_swirl',
  },
  {
    id: 'parrot', order: 12, name: 'Vẹt Cầu Vồng', kind: 'animal', vp: 2,
    thresholds: { feed: 5, play: 6, train: 4 },
    modelFile: 'animal-parrot.glb', fxPreset: 'feather_gold',
  },
  {
    id: 'axolotl', order: 13, name: 'Kỳ Nhông Axolotl', kind: 'animal', vp: 2,
    thresholds: { feed: 6, play: 5, train: 5 },
    modelFile: 'animal-axolotl.glb', fxPreset: 'water_splash',
  },
  {
    id: 'fox', order: 14, name: 'Cáo Đỏ', kind: 'animal', vp: 3,
    thresholds: { feed: 7, play: 6, train: 6 },
    modelFile: 'animal-fox.glb', fxPreset: 'leaf_swirl',
  },
  {
    id: 'raccoon', order: 15, name: 'Gấu Mèo', kind: 'animal', vp: 3,
    thresholds: { feed: 6, play: 6, train: 7 },
    modelFile: 'animal-raccoon.glb', fxPreset: 'spark_burst',
  },
  {
    id: 'koala', order: 16, name: 'Gấu Túi Koala', kind: 'animal', vp: 3,
    thresholds: { feed: 6, play: 7, train: 6 },
    modelFile: 'animal-koala.glb', fxPreset: 'leaf_swirl',
  },
  {
    id: 'penguin', order: 17, name: 'Chim Cánh Cụt', kind: 'animal', vp: 3,
    thresholds: { feed: 7, play: 6, train: 7 },
    modelFile: 'animal-penguin.glb', fxPreset: 'frost_ring',
  },
  {
    id: 'monkey', order: 18, name: 'Khỉ Tinh Nghịch', kind: 'animal', vp: 3,
    thresholds: { feed: 7, play: 7, train: 6 },
    modelFile: 'animal-monkey.glb', fxPreset: 'feather_gold',
  },
  {
    id: 'deer', order: 19, name: 'Hươu Sao', kind: 'animal', vp: 3,
    thresholds: { feed: 8, play: 6, train: 7 },
    modelFile: 'animal-deer.glb', fxPreset: 'holy_aura',
  },
  {
    id: 'zebra', order: 20, name: 'Ngựa Vằn', kind: 'animal', vp: 4,
    thresholds: { feed: 9, play: 8, train: 8 },
    modelFile: 'animal-zebra.glb', fxPreset: 'spark_burst',
  },
  {
    id: 'giraffe', order: 21, name: 'Hươu Cao Cổ', kind: 'animal', vp: 4,
    thresholds: { feed: 8, play: 9, train: 8 },
    modelFile: 'animal-giraffe.glb', fxPreset: 'holy_aura',
  },
  {
    id: 'eagle', order: 22, name: 'Đại Bàng', kind: 'animal', vp: 4,
    thresholds: { feed: 9, play: 8, train: 9 },
    modelFile: 'animal-eagle.glb', fxPreset: 'feather_gold',
  },
  {
    id: 'polar', order: 23, name: 'Gấu Bắc Cực', kind: 'animal', vp: 4,
    thresholds: { feed: 9, play: 9, train: 8 },
    modelFile: 'animal-polar.glb', fxPreset: 'frost_ring',
  },
  {
    id: 'elephant', order: 24, name: 'Voi Rừng', kind: 'animal', vp: 5,
    thresholds: { feed: 11, play: 9, train: 10 },
    modelFile: 'animal-elephant.glb', fxPreset: 'holy_aura',
  },
  {
    id: 'lion', order: 25, name: 'Sư Tử Vàng', kind: 'animal', vp: 5,
    thresholds: { feed: 10, play: 10, train: 11 },
    modelFile: 'animal-lion.glb', fxPreset: 'fire_ring',
  },
  {
    id: 'panda', order: 26, name: 'Gấu Trúc', kind: 'animal', vp: 5,
    thresholds: { feed: 11, play: 10, train: 10 },
    modelFile: 'animal-panda.glb', fxPreset: 'holy_aura',
  },

  // 5.2. 2 La Linh Vat Huyen Thoai
  {
    id: 'unicorn', order: 27, name: 'Kỳ Lân Ánh Sáng', kind: 'legendary', vp: 6,
    thresholds: { feed: 13, play: 11, train: 12 },
    modelFile: 'animal-unicorn.glb', fxPreset: 'legendary_unicorn',
    description: 'Linh Vật Huyền Thoại · +6 VP',
  },
  {
    id: 'dragon', order: 28, name: 'Rồng Ngọc Sở Thú', kind: 'legendary', vp: 7,
    thresholds: { feed: 14, play: 12, train: 13 },
    modelFile: 'animal-dragon.glb', fxPreset: 'legendary_dragon',
    description: 'Linh Vật Huyền Thoại · +7 VP',
  },

  // 5.3. 10 La Trang Bi (Gear)
  {
    id: 'gear_carrot_basket', order: 29, name: 'Giỏ Cà Rốt Tươi', kind: 'gear', vp: 0,
    thresholds: { feed: 5, play: 6, train: 6 },
    gearMode: 'permanent', gearEffect: 'feed_plus2',
    itemImage: 'crop_carrot.png',
    description: 'Vĩnh viễn: +2 điểm cho mỗi lượt Cho Ăn',
    fxPreset: 'gear_glow',
  },
  {
    id: 'gear_stone_ring', order: 30, name: 'Vòng Đu Quay Đá', kind: 'gear', vp: 0,
    thresholds: { feed: 6, play: 5, train: 6 },
    gearMode: 'permanent', gearEffect: 'play_plus2',
    itemImage: 'statue_ring.png',
    description: 'Vĩnh viễn: +2 điểm cho mỗi lượt Chơi Đùa',
    fxPreset: 'gear_glow',
  },
  {
    id: 'gear_train_sign', order: 31, name: 'Biển Huấn Luyện', kind: 'gear', vp: 0,
    thresholds: { feed: 6, play: 6, train: 5 },
    gearMode: 'permanent', gearEffect: 'train_plus2',
    itemImage: 'sign.png',
    description: 'Vĩnh viễn: +2 điểm cho mỗi lượt Huấn Luyện',
    fxPreset: 'gear_glow',
  },
  {
    id: 'gear_star_badge', order: 32, name: 'Huy Hiệu Ngôi Sao', kind: 'gear', vp: 0,
    thresholds: { feed: 7, play: 7, train: 7 },
    gearMode: 'permanent', gearEffect: 'all_plus1',
    itemImage: 'chipBlueWhite_border.png',
    description: 'Vĩnh viễn: +1 điểm cho tất cả mọi lượt tung',
    fxPreset: 'holy_aura',
  },
  {
    id: 'gear_explorer_tent', order: 33, name: 'Lều Khám Phá', kind: 'gear', vp: 0,
    thresholds: { feed: 5, play: 5, train: 6 },
    gearMode: 'permanent', gearEffect: 'hand_limit_11',
    itemImage: 'tent_detailedOpen.png',
    description: 'Vĩnh viễn: Tăng giới hạn bài trên tay lên 11 lá',
    fxPreset: 'holy_aura',
  },
  {
    id: 'gear_guardian_statue', order: 34, name: 'Tượng Hộ Mệnh', kind: 'gear', vp: 0,
    thresholds: { feed: 6, play: 5, train: 5 },
    gearMode: 'permanent', gearEffect: 'event_shield',
    itemImage: 'statue_obelisk.png',
    description: 'Vĩnh viễn: Miễn nhiễm mọi Sự Kiện bất lợi',
    fxPreset: 'holy_aura',
  },
  {
    id: 'gear_lucky_pumpkin', order: 35, name: 'Bí Ngô May Mắn', kind: 'gear', vp: 0,
    thresholds: { feed: 4, play: 4, train: 5 },
    gearMode: 'one_time', gearEffect: 'reroll_2',
    itemImage: 'crop_pumpkin.png',
    description: 'Dùng 1 lần: Tung lại tối đa 2 viên xúc xắc',
    fxPreset: 'gear_glow',
  },
  {
    id: 'gear_honey_pot', order: 36, name: 'Chậu Mật Hoa', kind: 'gear', vp: 0,
    thresholds: { feed: 4, play: 5, train: 4 },
    gearMode: 'one_time', gearEffect: 'boost_plus2',
    itemImage: 'pot_large.png',
    description: 'Dùng 1 lần: Cộng ngay +2 điểm cho lượt tung hiện tại',
    fxPreset: 'spark_burst',
  },
  {
    id: 'gear_cool_melon', order: 37, name: 'Dưa Hấu Giải Nhiệt', kind: 'gear', vp: 0,
    thresholds: { feed: 5, play: 4, train: 4 },
    gearMode: 'one_time', gearEffect: 'draw_2_free',
    itemImage: 'crop_melon.png',
    description: 'Dùng 1 lần: Rút ngay 2 lá Chăm Sóc không mất lượt',
    fxPreset: 'water_splash',
  },
  {
    id: 'gear_rescue_boat', order: 38, name: 'Xuồng Cứu Hộ', kind: 'gear', vp: 0,
    thresholds: { feed: 4, play: 4, train: 4 },
    gearMode: 'one_time', gearEffect: 'rescue_boat',
    itemImage: 'canoe.png',
    description: 'Dùng 1 lần: Khi trượt không phải bỏ lá và rút bù 1 lá',
    fxPreset: 'holy_aura',
  },

  // 5.4. 4 La Su Kien So Thu (Events)
  {
    id: 'event_golden_hour', order: 39, name: 'Giờ Vàng Mở Cửa', kind: 'event', vp: 0,
    eventEffect: 'golden_hour',
    itemImage: 'flower_yellowA.png',
    description: 'Cả 2 người chơi cùng rút ngay 2 lá Chăm Sóc',
    fxPreset: 'event_sun',
  },
  {
    id: 'event_tropical_rain', order: 40, name: 'Cơn Mưa Rừng Nhiệt Đới', kind: 'event', vp: 0,
    eventEffect: 'tropical_rain',
    itemImage: 'mushroom_redGroup.png',
    description: 'Cả 2 chọn bỏ 1 lá trên tay (miễn nếu có Tượng Hộ Mệnh)',
    fxPreset: 'event_rain',
  },
  {
    id: 'event_gift_exchange', order: 41, name: 'Trao Đổi Quà Tặng', kind: 'event', vp: 0,
    eventEffect: 'gift_exchange',
    itemImage: 'campfire_logs.png',
    description: 'Cả 2 bí mật chọn 1 lá trên tay tặng đối thủ (miễn nếu có Tượng Hộ Mệnh)',
    fxPreset: 'event_swap',
  },
  {
    id: 'event_renewal_festival', order: 42, name: 'Ngày Hội Đổi Mới', kind: 'event', vp: 0,
    eventEffect: 'renewal_festival',
    itemImage: 'tree_palmDetailedTall.png',
    description: 'Thay lá Động Vật ít điểm nhất trên sân bằng lá mới; cả 2 rút thêm 1 lá',
    fxPreset: 'event_breeze',
  },
];

export const ZOO_CARD_MAP: Record<string, ZooCardDef> = Object.fromEntries(
  ZOO_CARDS.map((c) => [c.id, c]),
);

export const AVATARS: AvatarDef[] = [
  { id: 'female-a', name: 'Mai Anh', role: 'Hướng Dẫn Viên', modelFile: 'character-female-a.glb' },
  { id: 'female-b', name: 'Lan Chi', role: 'Bác Sĩ Thú Y', modelFile: 'character-female-b.glb' },
  { id: 'female-c', name: 'Hà My', role: 'Nhà Thực Vật', modelFile: 'character-female-c.glb' },
  { id: 'female-d', name: 'Thảo Vy', role: 'Huấn Luyện Viên', modelFile: 'character-female-d.glb' },
  { id: 'female-e', name: 'Ngọc Hân', role: 'Thủ Lĩnh Rừng', modelFile: 'character-female-e.glb' },
  { id: 'male-a', name: 'Minh Khôi', role: 'Người Giữ Chuồng', modelFile: 'character-male-a.glb' },
  { id: 'male-b', name: 'Gia Bảo', role: 'Kiểm Lâm Nhí', modelFile: 'character-male-b.glb' },
  { id: 'male-c', name: 'Hoàng Nam', role: 'Chuyên Gia Thú', modelFile: 'character-male-c.glb' },
  { id: 'male-d', name: 'Đức Anh', role: 'Nhiếp Ảnh Gia', modelFile: 'character-male-d.glb' },
  { id: 'worker', name: 'Chú Hùng', role: 'Quản Lý Sở Thú', modelFile: 'character-worker.glb' },
];

export const AVATAR_MAP: Record<string, AvatarDef> = Object.fromEntries(
  AVATARS.map((a) => [a.id, a]),
);

export const EMOTES: EmoteDef[] = [
  { id: 'happy', label: 'Vui vẻ', imageFile: 'emote_faceHappy.png' },
  { id: 'laugh', label: 'Cười lớn', imageFile: 'emote_laugh.png' },
  { id: 'heart', label: 'Thả tim', imageFile: 'emote_heart.png' },
  { id: 'star', label: 'Tuyệt vời', imageFile: 'emote_star.png' },
  { id: 'drops', label: 'Hồi hộp', imageFile: 'emote_drops.png' },
  { id: 'angry', label: 'Quyết tâm', imageFile: 'emote_faceAngry.png' },
  { id: 'sad', label: 'Tiếc quá', imageFile: 'emote_faceSad.png' },
  { id: 'excl', label: 'Bất ngờ', imageFile: 'emote_exclamation.png' },
  { id: 'quest', label: 'Khó hiểu', imageFile: 'emote_question.png' },
  { id: 'sleep', label: 'Buồn ngủ', imageFile: 'emote_sleep.png' },
];

export const EMOTE_MAP: Record<string, EmoteDef> = Object.fromEntries(
  EMOTES.map((e) => [e.id, e]),
);

export const TET_VIDEO_ID = 'ALU4MWniHvY';

export const TET_PLAYLIST: TetTrack[] = [
  { title: 'Tạm Biệt Năm Cũ Qua', startSeconds: 0 },
  { title: 'Nàng Xuân', startSeconds: 238 },
  { title: 'Đoản Xuân Ca', startSeconds: 399 },
  { title: 'Mùa Xuân Ơi', startSeconds: 599 },
  { title: 'Như Hoa Mùa Xuân', startSeconds: 760 },
  { title: 'Ngày Tết Quê Em', startSeconds: 969 },
  { title: 'Tết Ơi Tết À', startSeconds: 1144 },
  { title: 'Phố Xuân', startSeconds: 1350 },
  { title: 'Bài Ca Tết Cho Em', startSeconds: 1560 },
  { title: 'Tết Đong Đầy', startSeconds: 1756 },
  { title: 'Thì Thầm Mùa Xuân', startSeconds: 2022 },
  { title: 'Cánh Thiệp Đầu Xuân', startSeconds: 2223 },
  { title: 'Con Bướm Xuân', startSeconds: 2374 },
  { title: 'Tết Bình An', startSeconds: 2564 },
  { title: 'Tết Là Tết', startSeconds: 2764 },
  { title: 'Xuân Phát Tài', startSeconds: 3040 },
];

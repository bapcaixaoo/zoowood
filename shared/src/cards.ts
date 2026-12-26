import type { CareColor, ZooCardDef } from './types.js';

export const YOUTUBE_TET_VIDEO_ID = 'ALU4MWniHvY';

export interface TetTrack {
  index: number;
  startSeconds: number;
  title: string;
}

export const TET_BGM_TRACKS: TetTrack[] = [
  { index: 0, startSeconds: 0, title: 'Tạm Biệt Năm Cũ Qua' },
  { index: 1, startSeconds: 238, title: 'Nàng Xuân' },
  { index: 2, startSeconds: 399, title: 'Đoản Xuân Ca' },
  { index: 3, startSeconds: 599, title: 'Mùa Xuân Ơi' },
  { index: 4, startSeconds: 760, title: 'Như Hoa Mùa Xuân' },
  { index: 5, startSeconds: 969, title: 'Ngày Tết Quê Em' },
  { index: 6, startSeconds: 1144, title: 'Tết Ơi Tết À' },
  { index: 7, startSeconds: 1350, title: 'Phố Xuân' },
  { index: 8, startSeconds: 1560, title: 'Bài Ca Tết Cho Em' },
  { index: 9, startSeconds: 1756, title: 'Tết Đong Đầy' },
  { index: 10, startSeconds: 2022, title: 'Thì Thầm Mùa Xuân' },
  { index: 11, startSeconds: 2223, title: 'Cánh Thiệp Đầu Xuân' },
  { index: 12, startSeconds: 2374, title: 'Con Bướm Xuân' },
  { index: 13, startSeconds: 2564, title: 'Tết Bình An' },
  { index: 14, startSeconds: 2764, title: 'Tết Là Tết' },
  { index: 15, startSeconds: 3040, title: 'Xuân Phát Tài' },
];

export interface CareColorMeta {
  id: CareColor;
  label: string;
  shortLabel: string;
  hex: string;
  darkHex: string;
  bgHex: string;
  borderHex: string;
  symbol: string;
}

export const CARE_COLORS: Record<CareColor, CareColorMeta> = {
  red: {
    id: 'red',
    label: 'Đỏ',
    shortLabel: 'Đỏ',
    hex: '#DC2626',
    darkHex: '#991B1B',
    bgHex: '#FEE2E2',
    borderHex: '#F87171',
    symbol: '♥',
  },
  blue: {
    id: 'blue',
    label: 'Xanh Dương',
    shortLabel: 'Lam',
    hex: '#2563EB',
    darkHex: '#1E40AF',
    bgHex: '#DBEAFE',
    borderHex: '#60A5FA',
    symbol: '◆',
  },
  green: {
    id: 'green',
    label: 'Xanh Lá',
    shortLabel: 'Lục',
    hex: '#16A34A',
    darkHex: '#166534',
    bgHex: '#DCFCE7',
    borderHex: '#4ADE80',
    symbol: '♣',
  },
  amber: {
    id: 'amber',
    label: 'Cam Vàng',
    shortLabel: 'Vàng',
    hex: '#D97706',
    darkHex: '#92400E',
    bgHex: '#FEF3C7',
    borderHex: '#FBBF24',
    symbol: '★',
  },
  purple: {
    id: 'purple',
    label: 'Tím',
    shortLabel: 'Tím',
    hex: '#7C3AED',
    darkHex: '#5B21B6',
    bgHex: '#EDE9FE',
    borderHex: '#A78BFA',
    symbol: '♠',
  },
};

export const CARE_COLOR_ORDER: CareColor[] = ['red', 'blue', 'green', 'amber', 'purple'];

export interface PlayerColorMeta {
  id: string;
  label: string;
  hex: string;
  softBg: string;
  border: string;
}

export const PLAYER_COLORS: PlayerColorMeta[] = [
  { id: 'coral', label: 'Đỏ San Hô', hex: '#E11D48', softBg: '#FFE4E6', border: '#FB7185' },
  { id: 'ocean', label: 'Xanh Đại Dương', hex: '#0284C7', softBg: '#E0F2FE', border: '#38BDF8' },
  { id: 'forest', label: 'Xanh Rừng', hex: '#15803D', softBg: '#DCFCE7', border: '#4ADE80' },
  { id: 'sun', label: 'Vàng Nắng', hex: '#CA8A04', softBg: '#FEF9C3', border: '#FACC15' },
  { id: 'berry', label: 'Tím Mận', hex: '#7E22CE', softBg: '#F3E8FF', border: '#C084FC' },
  { id: 'tangerine', label: 'Cam Quýt', hex: '#EA580C', softBg: '#FFEDD5', border: '#FB923C' },
  { id: 'teal', label: 'Ngọc Bích', hex: '#0F766E', softBg: '#CCFBF1', border: '#2DD4BF' },
  { id: 'slate', label: 'Xanh Đá', hex: '#334155', softBg: '#E2E8F0', border: '#64748B' },
];

export interface AvatarPetDef {
  id: string;
  label: string;
  assetFile: string;
}

export const AVATAR_PETS: AvatarPetDef[] = [
  { id: 'animal-tiger', label: 'Hổ Con', assetFile: 'animal-tiger.glb' },
  { id: 'animal-platypus', label: 'Thú Mỏ Vịt', assetFile: 'animal-platypus.glb' },
  { id: 'animal-beaver', label: 'Hải Ly', assetFile: 'animal-beaver.glb' },
  { id: 'animal-buffalo', label: 'Trâu Rừng', assetFile: 'animal-buffalo.glb' },
  { id: 'animal-cow', label: 'Bò Sữa', assetFile: 'animal-cow.glb' },
  { id: 'animal-goat', label: 'Dê Núi', assetFile: 'animal-goat.glb' },
  { id: 'animal-jackalope', label: 'Thỏ Sừng', assetFile: 'animal-jackalope.glb' },
  { id: 'animal-yeti', label: 'Người Tuyết', assetFile: 'animal-yeti.glb' },
  { id: 'animal-fox', label: 'Cáo Đỏ', assetFile: 'animal-fox.glb' },
  { id: 'animal-penguin', label: 'Chim Cánh Cụt', assetFile: 'animal-penguin.glb' },
  { id: 'animal-panda', label: 'Gấu Trúc', assetFile: 'animal-panda.glb' },
  { id: 'animal-dog', label: 'Cún Shiba', assetFile: 'animal-dog.glb' },
];

export interface EmoteDef {
  key: string;
  label: string;
  file: string;
}

export const EMOTE_LIST: EmoteDef[] = [
  { key: 'happy', label: 'Vui', file: 'emote_faceHappy.png' },
  { key: 'laugh', label: 'Cười', file: 'emote_laugh.png' },
  { key: 'heart', label: 'Tim', file: 'emote_heart.png' },
  { key: 'star', label: 'Tuyệt', file: 'emote_star.png' },
  { key: 'drops', label: 'Toát mồ hôi', file: 'emote_drops.png' },
  { key: 'angry', label: 'Cay', file: 'emote_faceAngry.png' },
  { key: 'sad', label: 'Buồn', file: 'emote_faceSad.png' },
  { key: 'exclamation', label: 'Bất ngờ', file: 'emote_exclamation.png' },
  { key: 'question', label: 'Ủa?', file: 'emote_question.png' },
  { key: 'sleep', label: 'Buồn ngủ', file: 'emote_sleep.png' },
];

/** Exact 42 Zoo Cards matching rule.md Section 5 */
export const ZOO_CARDS: ZooCardDef[] = [
  // 5.1. 26 Regular Animals
  { id: 1, key: 'chick', name: 'Gà Con', kind: 'animal', vp: 1, thresholds: { feed: 4, play: 3, train: 3 }, assetType: 'pet', assetFile: 'animal-chick.glb', fx: ['pickups/collect-burst.js'] },
  { id: 2, key: 'mouse', name: 'Chuột Nhắt', kind: 'animal', vp: 1, thresholds: { feed: 3, play: 4, train: 3 }, assetType: 'pet', assetFile: 'animal-mouse.glb', fx: ['pickups/collect-burst.js'] },
  { id: 3, key: 'hamster', name: 'Hamster', kind: 'animal', vp: 1, thresholds: { feed: 4, play: 3, train: 4 }, assetType: 'pet', assetFile: 'animal-hamster.glb', fx: ['pickups/heart-pickup.js'] },
  { id: 4, key: 'bunny', name: 'Thỏ Trắng', kind: 'animal', vp: 1, thresholds: { feed: 3, play: 3, train: 4 }, assetType: 'pet', assetFile: 'animal-bunny.glb', fx: ['nature/healing-bloom.js'] },
  { id: 5, key: 'bee', name: 'Ong Mật', kind: 'animal', vp: 1, thresholds: { feed: 4, play: 4, train: 3 }, assetType: 'pet', assetFile: 'animal-bee.glb', fx: ['critters/butterfly.js'] },
  { id: 6, key: 'crab', name: 'Cua Đỏ', kind: 'animal', vp: 1, thresholds: { feed: 3, play: 4, train: 4 }, assetType: 'pet', assetFile: 'animal-crab.glb', fx: ['water/bubbles.js'] },

  { id: 7, key: 'cat', name: 'Mèo Tam Thể', kind: 'animal', vp: 2, thresholds: { feed: 5, play: 4, train: 5 }, assetType: 'pet', assetFile: 'animal-cat.glb', fx: ['pickups/heart-pickup.js'] },
  { id: 8, key: 'dog', name: 'Cún Shiba', kind: 'animal', vp: 2, thresholds: { feed: 5, play: 5, train: 4 }, assetType: 'pet', assetFile: 'animal-dog.glb', fx: ['pickups/heart-pickup.js'] },
  { id: 9, key: 'pig', name: 'Heo Hồng', kind: 'animal', vp: 2, thresholds: { feed: 4, play: 5, train: 5 }, assetType: 'pet', assetFile: 'animal-pig.glb', fx: ['spawn/poof.js'] },
  { id: 10, key: 'mallard', name: 'Vịt Cổ Xanh', kind: 'animal', vp: 2, thresholds: { feed: 5, play: 4, train: 6 }, assetType: 'pet', assetFile: 'animal-mallard.glb', fx: ['water/splash.js'] },
  { id: 11, key: 'squirrel', name: 'Sóc Nâu', kind: 'animal', vp: 2, thresholds: { feed: 6, play: 4, train: 5 }, assetType: 'pet', assetFile: 'animal-squirrel.glb', fx: ['nature/healing-bloom.js'] },
  { id: 12, key: 'parrot', name: 'Vẹt Cầu Vồng', kind: 'animal', vp: 2, thresholds: { feed: 5, play: 6, train: 4 }, assetType: 'pet', assetFile: 'animal-parrot.glb', fx: ['holy/feather-burst.js'] },
  { id: 13, key: 'axolotl', name: 'Kỳ Nhông Axolotl', kind: 'animal', vp: 2, thresholds: { feed: 6, play: 5, train: 5 }, assetType: 'pet', assetFile: 'animal-axolotl.glb', fx: ['critters/jellyfish.js'] },

  { id: 14, key: 'fox', name: 'Cáo Đỏ', kind: 'animal', vp: 3, thresholds: { feed: 7, play: 6, train: 6 }, assetType: 'pet', assetFile: 'animal-fox.glb', fx: ['nature/healing-bloom.js'] },
  { id: 15, key: 'raccoon', name: 'Gấu Mèo', kind: 'animal', vp: 3, thresholds: { feed: 6, play: 6, train: 7 }, assetType: 'pet', assetFile: 'animal-raccoon.glb', fx: ['pickups/collect-burst.js'] },
  { id: 16, key: 'koala', name: 'Gấu Túi Koala', kind: 'animal', vp: 3, thresholds: { feed: 6, play: 7, train: 6 }, assetType: 'pet', assetFile: 'animal-koala.glb', fx: ['nature/healing-bloom.js'] },
  { id: 17, key: 'penguin', name: 'Chim Cánh Cụt', kind: 'animal', vp: 3, thresholds: { feed: 7, play: 6, train: 7 }, assetType: 'pet', assetFile: 'animal-penguin.glb', fx: ['ice/snowflake-burst.js'] },
  { id: 18, key: 'monkey', name: 'Khỉ Tinh Nghịch', kind: 'animal', vp: 3, thresholds: { feed: 7, play: 7, train: 6 }, assetType: 'pet', assetFile: 'animal-monkey.glb', fx: ['pickups/power-star.js'] },
  { id: 19, key: 'deer', name: 'Hươu Sao', kind: 'animal', vp: 3, thresholds: { feed: 8, play: 6, train: 7 }, assetType: 'pet', assetFile: 'animal-deer.glb', fx: ['holy/blessing.js'] },

  { id: 20, key: 'zebra', name: 'Ngựa Vằn', kind: 'animal', vp: 4, thresholds: { feed: 9, play: 8, train: 8 }, assetType: 'pet', assetFile: 'animal-zebra.glb', fx: ['impacts/crit-hit.js'] },
  { id: 21, key: 'giraffe', name: 'Hươu Cao Cổ', kind: 'animal', vp: 4, thresholds: { feed: 8, play: 9, train: 8 }, assetType: 'pet', assetFile: 'animal-giraffe.glb', fx: ['holy/blessing.js'] },
  { id: 22, key: 'eagle', name: 'Đại Bàng', kind: 'animal', vp: 4, thresholds: { feed: 9, play: 8, train: 9 }, assetType: 'pet', assetFile: 'animal-eagle.glb', fx: ['holy/feather-burst.js'] },
  { id: 23, key: 'polar', name: 'Gấu Bắc Cực', kind: 'animal', vp: 4, thresholds: { feed: 9, play: 9, train: 8 }, assetType: 'pet', assetFile: 'animal-polar.glb', fx: ['ice/frost-nova.js'] },

  { id: 24, key: 'elephant', name: 'Voi Rừng', kind: 'animal', vp: 5, thresholds: { feed: 11, play: 9, train: 10 }, assetType: 'pet', assetFile: 'animal-elephant.glb', fx: ['holy/holy-pillar.js'] },
  { id: 25, key: 'lion', name: 'Sư Tử Vàng', kind: 'animal', vp: 5, thresholds: { feed: 10, play: 10, train: 11 }, assetType: 'pet', assetFile: 'animal-lion.glb', fx: ['fire/fire-ring.js'] },
  { id: 26, key: 'panda', name: 'Gấu Trúc', kind: 'animal', vp: 5, thresholds: { feed: 11, play: 10, train: 10 }, assetType: 'pet', assetFile: 'animal-panda.glb', fx: ['holy/sunburst.js'] },

  // 5.2. 2 Legendary Mascots
  { id: 27, key: 'unicorn', name: 'Kỳ Lân Ánh Sáng', kind: 'legendary', vp: 6, thresholds: { feed: 13, play: 11, train: 12 }, assetType: 'pet', assetFile: 'animal-unicorn.glb', fx: ['holy/sunburst.js', 'arcane/star-fall.js', 'ui/achievement.js'] },
  { id: 28, key: 'dragon', name: 'Rồng Ngọc Sở Thú', kind: 'legendary', vp: 7, thresholds: { feed: 14, play: 12, train: 13 }, assetType: 'pet', assetFile: 'animal-dragon.glb', fx: ['explosions/firework-burst.js', 'holy/holy-pillar.js', 'ui/achievement.js'] },

  // 5.3. 10 Gear Cards (6 permanent, 4 one-shot)
  { id: 29, key: 'carrot_basket', name: 'Giỏ Cà Rốt Tươi', kind: 'gear_permanent', vp: 0, thresholds: { feed: 5, play: 6, train: 6 }, assetType: 'item', assetFile: 'crop_carrot.png', fx: ['pickups/power-star.js'], gearEffect: 'feed_plus2', description: 'Vĩnh viễn: +2 điểm cho mọi lượt Cho Ăn' },
  { id: 30, key: 'stone_ring', name: 'Vòng Đu Quay Đá', kind: 'gear_permanent', vp: 0, thresholds: { feed: 6, play: 5, train: 6 }, assetType: 'item', assetFile: 'statue_ring.png', fx: ['pickups/power-star.js'], gearEffect: 'play_plus2', description: 'Vĩnh viễn: +2 điểm cho mọi lượt Chơi Đùa' },
  { id: 31, key: 'training_sign', name: 'Biển Huấn Luyện', kind: 'gear_permanent', vp: 0, thresholds: { feed: 6, play: 6, train: 5 }, assetType: 'item', assetFile: 'sign.png', fx: ['pickups/power-star.js'], gearEffect: 'train_plus2', description: 'Vĩnh viễn: +2 điểm cho mọi lượt Huấn Luyện' },
  { id: 32, key: 'star_badge', name: 'Huy Hiệu Ngôi Sao', kind: 'gear_permanent', vp: 0, thresholds: { feed: 7, play: 7, train: 7 }, assetType: 'item', assetFile: 'chipBlueWhite_border.png', fx: ['holy/halo.js'], gearEffect: 'all_plus1', description: 'Vĩnh viễn: +1 điểm cho tất cả mọi lượt tung' },
  { id: 33, key: 'explorer_tent', name: 'Lều Khám Phá', kind: 'gear_permanent', vp: 0, thresholds: { feed: 5, play: 5, train: 6 }, assetType: 'item', assetFile: 'tent_detailedOpen.png', fx: ['holy/blessing.js'], gearEffect: 'hand_limit_11', description: 'Vĩnh viễn: Tăng giới hạn bài trên tay lên 11 lá' },
  { id: 34, key: 'guardian_statue', name: 'Tượng Hộ Mệnh', kind: 'gear_permanent', vp: 0, thresholds: { feed: 6, play: 5, train: 5 }, assetType: 'item', assetFile: 'statue_obelisk.png', fx: ['holy/divine-shield.js'], gearEffect: 'event_immune', description: 'Vĩnh viễn: Miễn nhiễm mọi Sự Kiện bất lợi' },

  { id: 35, key: 'lucky_pumpkin', name: 'Bí Ngô May Mắn', kind: 'gear_oneshot', vp: 0, thresholds: { feed: 4, play: 4, train: 5 }, assetType: 'item', assetFile: 'crop_pumpkin.png', fx: ['arcane/magic-circle-cast.js'], gearEffect: 'reroll_2', description: 'Dùng 1 lần: Tung lại tối đa 2 viên xúc xắc sau khi tung' },
  { id: 36, key: 'nectar_pot', name: 'Chậu Mật Hoa', kind: 'gear_oneshot', vp: 0, thresholds: { feed: 4, play: 5, train: 4 }, assetType: 'item', assetFile: 'pot_large.png', fx: ['pickups/collect-burst.js'], gearEffect: 'roll_plus2', description: 'Dùng 1 lần: Cộng ngay +2 điểm cho lượt tung hiện tại' },
  { id: 37, key: 'cool_melon', name: 'Dưa Hấu Giải Nhiệt', kind: 'gear_oneshot', vp: 0, thresholds: { feed: 5, play: 4, train: 4 }, assetType: 'item', assetFile: 'crop_melon.png', fx: ['water/bubbles.js'], gearEffect: 'draw_2_free', description: 'Dùng 1 lần: Rút ngay 2 lá Chăm Sóc không mất lượt' },
  { id: 38, key: 'rescue_canoe', name: 'Xuồng Cứu Hộ', kind: 'gear_oneshot', vp: 0, thresholds: { feed: 4, play: 4, train: 4 }, assetType: 'item', assetFile: 'canoe.png', fx: ['holy/divine-shield.js'], gearEffect: 'fail_rescue', description: 'Dùng 1 lần: Khi tung trượt, giữ lại toàn bộ bài và rút bù 1 lá' },

  // 5.4. 4 Zoo Event Cards
  { id: 39, key: 'golden_hour', name: 'Giờ Vàng Mở Cửa', kind: 'event', vp: 0, assetType: 'item', assetFile: 'flower_yellowA.png', fx: ['ui/confetti.js'], eventEffect: 'golden_hour', description: 'Cả 2 người chơi cùng rút ngay 2 lá Chăm Sóc' },
  { id: 40, key: 'rainstorm', name: 'Cơn Mưa Rừng Nhiệt Đới', kind: 'event', vp: 0, assetType: 'item', assetFile: 'mushroom_redGroup.png', fx: ['weather/rain.js'], eventEffect: 'rainstorm', description: 'Cả 2 chọn bỏ 1 lá trên tay (miễn nếu có Tượng Hộ Mệnh)' },
  { id: 41, key: 'gift_exchange', name: 'Trao Đổi Quà Tặng', kind: 'event', vp: 0, assetType: 'item', assetFile: 'campfire_logs.png', fx: ['arcane/blink-in.js'], eventEffect: 'gift_exchange', description: 'Cả 2 bí mật chọn 1 lá trên tay tặng đối thủ (miễn nếu có Tượng Hộ Mệnh)' },
  { id: 42, key: 'renovation', name: 'Ngày Hội Đổi Mới', kind: 'event', vp: 0, assetType: 'item', assetFile: 'tree_palmDetailedTall.png', fx: ['nature/leaf-storm.js'], eventEffect: 'renovation', description: 'Thay lá Động Vật ít điểm nhất trên sân bằng lá mới; cả 2 rút thêm 1 lá' },
];

export const ZOO_CARD_BY_ID = new Map<number, ZooCardDef>(ZOO_CARDS.map((c) => [c.id, c]));
export const ZOO_CARD_BY_KEY = new Map<string, ZooCardDef>(ZOO_CARDS.map((c) => [c.key, c]));

export function getPlayerColorMeta(colorId: string): PlayerColorMeta {
  return PLAYER_COLORS.find((c) => c.id === colorId) ?? PLAYER_COLORS[0];
}

export function getAvatarPetDef(avatarId: string): AvatarPetDef {
  return AVATAR_PETS.find((p) => p.id === avatarId) ?? AVATAR_PETS[0];
}

export const APPROACH_META = {
  feed: { key: 'feed' as const, label: 'Cho Ăn', rule: 'Sảnh liên tiếp', color: '#EA580C', bg: '#FFEDD5', border: '#FB923C' },
  play: { key: 'play' as const, label: 'Chơi Đùa', rule: 'Cùng con số', color: '#0284C7', bg: '#E0F2FE', border: '#38BDF8' },
  train: { key: 'train' as const, label: 'Huấn Luyện', rule: 'Cùng màu sắc', color: '#16A34A', bg: '#DCFCE7', border: '#4ADE80' },
};

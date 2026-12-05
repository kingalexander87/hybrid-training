import type { Focus } from './types';

export interface Mobility {
  title: string;
  intro: string;
  moves: string[];
}

export function mobilityFor(focus: Focus): Mobility {
  switch (focus) {
    case 'legs':
      return {
        title: 'After legs',
        intro: 'A few minutes is enough. Skip anything that pinches.',
        moves: [
          'Couch stretch, 45 seconds each side.',
          'Calf stretch on a step, 30 seconds each side.',
          'Figure-4 glute stretch, 45 seconds each side.',
          '90/90 hip switches, 8 slow reps.',
        ],
      };
    case 'push':
      return {
        title: 'After push',
        intro: 'Open the chest and shoulders. Easy range.',
        moves: [
          'Doorway chest stretch, 30 seconds each arm.',
          'Overhead triceps stretch, 30 seconds each side.',
          'Open-book thoracic rotation, 5 each side.',
          'Wrist circles, then a forearm stretch.',
        ],
      };
    case 'pull':
      return {
        title: 'After pull',
        intro: 'Lats and upper back.',
        moves: [
          'Lat stretch in a doorway, 30 seconds each side.',
          'Thread the needle, 5 slow reps each side.',
          'Biceps wall stretch, 30 seconds each arm.',
          'Chin tucks, 8 slow reps.',
        ],
      };
    case 'run':
      return {
        title: 'After the run',
        intro: 'Calves, hips, and hamstrings.',
        moves: [
          'Standing calf stretch, 30 seconds each side.',
          'Half-kneeling hip flexor, 45 seconds each side.',
          'Hamstring stretch with a soft knee, 30 seconds each side.',
          'Figure-4 glute stretch, 45 seconds each side.',
        ],
      };
    case 'hybrid':
      return {
        title: 'After the circuit',
        intro: 'Hips, calves, and a little upper back.',
        moves: [
          'Half-kneeling hip flexor, 30 seconds each side.',
          'Calf stretch, 30 seconds each side.',
          'Open-book thoracic rotation, 5 each side.',
          'Easy squat hold, 20 seconds, if the knees feel fine.',
        ],
      };
    case 'bike':
    case 'brick':
      return {
        title: 'After the ride',
        intro: 'Hips and low back.',
        moves: [
          'Half-kneeling hip flexor, 45 seconds each side.',
          'Figure-4 glute stretch, 45 seconds each side.',
          'Open-book thoracic rotation, 5 each side.',
          'Calf stretch, 30 seconds each side.',
        ],
      };
    case 'swim':
      return {
        title: 'After the swim',
        intro: 'Shoulders and upper back.',
        moves: [
          'Doorway chest stretch, 30 seconds each arm.',
          'Thread the needle, 5 each side.',
          'Chin tucks, 8 slow reps.',
          'Easy arm circles, 10 each way.',
        ],
      };
    case 'race':
      return {
        title: 'After the event',
        intro: 'Nothing required. Walk a little if walking feels good.',
        moves: ['Easy walk, 5–10 minutes.', 'Calf and hip flexor stretches only if you want them.'],
      };
    case 'rest':
      return {
        title: 'Rest day',
        intro: 'Nothing required. A five-minute walk or the sauna if you want it.',
        moves: ['Optional: open-book rotations, 5 each side.', 'Optional: a short walk.'],
      };
    default:
      return {
        title: 'After training',
        intro: 'A short general flush.',
        moves: [
          'Hip flexor stretch, 30 seconds each side.',
          'Open-book thoracic rotation, 5 each side.',
          'Calf stretch, 30 seconds each side.',
          'Easy child’s pose, 45 seconds.',
        ],
      };
  }
}

export const FOCUS_CHIPS = ['Legs', 'Chest', 'Back', 'Shoulders', 'Hips', 'Calves', 'Full body'];
export const DURATION_CHIPS = [10, 15, 20, 30];

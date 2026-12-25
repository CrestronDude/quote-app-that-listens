// Three jobs spoken by a computer voice, for a first try without a microphone. The people and jobs are made up.

export const SAMPLES = [
  {
    id: 'deck',
    name: 'Deck',
    words:
      'This one is for Dana. Take out the old deck, ten by twelve feet, and haul it away. Then build a cedar deck, ' +
      'twelve by sixteen feet, with railing along the front and both short sides, and four steps.',
  },
  {
    id: 'bathroom',
    name: 'Bathroom',
    words:
      'Bathroom for Marcus. The floor is eight by ten feet. Take up the old tile and put down porcelain. New toilet, ' +
      'new vanity. Paint the walls, they are eight feet high, two coats.',
  },
  {
    id: 'basement',
    name: 'Basement',
    words:
      'For Priya, the basement. Frame one wall, twenty feet long and eight feet high, with drywall on both sides. ' +
      'Two doors, six pot lights, and vinyl plank on the floor, twenty by fourteen.',
  },
] as const;

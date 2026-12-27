/**
 * What each muscle (group) of the map is: its anatomical name, where it lies and what it does, for the muscle map's own
 * page. English; translated through pl.json like every text. Simplifications are said in `note`.
 */
import type { Muscle } from './library';

export interface MuscleInfo {
  /** The anatomical name (Latin), as anatomy atlases give it. */
  anatomy: string;
  where: string;
  does: string;
  note?: string;
}

export const MUSCLE_INFO: Record<Muscle, MuscleInfo> = {
  chest: {
    anatomy: 'Pectoralis major and minor',
    where: 'The front of the chest, from the breastbone and collarbone to the upper arm.',
    does: 'Brings the arms forward and towards the body: pushing, pressing, hugging.'
  },
  shoulders: {
    anatomy: 'Deltoid, anterior and lateral parts',
    where: 'The cap of the shoulder, at the front and the side.',
    does: 'Lifts the arm forward and to the side; works in every press above the head.'
  },
  rear: {
    anatomy: 'Deltoid, posterior part',
    where: 'The back of the shoulder cap.',
    does: 'Takes the arm back and turns it out; keeps the shoulders upright against pressing.'
  },
  biceps: {
    anatomy: 'Biceps brachii (and brachialis under it)',
    where: 'The front of the upper arm.',
    does: 'Bends the elbow and turns the palm up; helps in every pull.'
  },
  triceps: {
    anatomy: 'Triceps brachii',
    where: 'The back of the upper arm, three heads.',
    does: 'Straightens the elbow; finishes every press and push-up.'
  },
  forearms: {
    anatomy: 'Flexors and extensors of the wrist and fingers, brachioradialis',
    where: 'Between the elbow and the wrist.',
    does: 'Grip and the wrist; they hold the bar in deadlifts and rows.'
  },
  abs: {
    anatomy: 'Rectus abdominis (and transversus abdominis under it)',
    where: 'The front of the belly, from the ribs to the pelvis.',
    does: 'Bends the trunk forward and keeps it stiff under a load.'
  },
  obliques: {
    anatomy: 'External and internal obliques',
    where: 'The sides of the belly.',
    does: 'Turn and bend the trunk sideways, and stop it from turning when it should not.'
  },
  lats: {
    anatomy: 'Latissimus dorsi (with teres major)',
    where: 'The widest muscle of the back: from the lower spine and pelvis up the sides to the upper arm.',
    does: 'Pulls the arm down and back: pull-ups, pulldowns, rows.'
  },
  upper: {
    anatomy: 'Trapezius and rhomboids',
    where: 'From the neck over the shoulder blades to the middle of the back.',
    does: 'Moves and holds the shoulder blades: draws them together, lifts and lowers them.',
    note: 'The map draws the trapezius; the rhomboids lie under it.'
  },
  lower: {
    anatomy: 'Erector spinae',
    where: 'Two bands along the spine, most felt at the lower back.',
    does: 'Straightens the back and holds it straight under a load.',
    note: 'They run the whole length of the spine; the map draws them where training them is felt.'
  },
  glutes: {
    anatomy: 'Gluteus maximus, medius and minimus',
    where: 'The buttocks and the side of the hip.',
    does: 'Straighten the hip (standing up, the end of a deadlift) and steady the pelvis on one leg.'
  },
  quads: {
    anatomy: 'Quadriceps femoris',
    where: 'The front of the thigh, four heads.',
    does: 'Straighten the knee; the main muscle of squats, lunges and running uphill.'
  },
  hams: {
    anatomy: 'Biceps femoris, semitendinosus and semimembranosus',
    where: 'The back of the thigh, from the seat bone to below the knee.',
    does: 'Bend the knee and straighten the hip: deadlifts, the push of sprinting.'
  },
  adductors: {
    anatomy: 'Adductor magnus, longus and brevis, gracilis',
    where: 'The inner thigh.',
    does: 'Draw the legs together and help straighten the hip at the bottom of a squat.'
  },
  calves: {
    anatomy: 'Gastrocnemius and soleus',
    where: 'The back of the lower leg.',
    does: 'Push off the ground through the toes: walking, running, jumping.'
  },
  hipflex: {
    anatomy: 'Iliopsoas (with rectus femoris)',
    where: 'Deep at the front of the hip, from the lower spine to the top of the thigh.',
    does: 'Lift the knee towards the chest; tight from long sitting.',
    note: 'They lie deep: the map draws them where they cross the front of the hip.'
  }
};

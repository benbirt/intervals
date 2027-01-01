// The step names with a recorded clip in site/sounds/, as they are spoken.
// After changing them, run //tools/sounds to record the clips again.

export const NAMES = `
Work, Rest, Long rest, Recover, Recovery, Active recovery, Break, Water, Transition, Walk, Jog, Run, Sprint, Easy, Hard,
Steady, Moderate, Fast, Slow, Warm up, Cool down, Stretch, Mobility, Get ready, Switch sides, Left side, Right side,
Ski, Ski erg, Row, Rowing, Bike, Assault bike, Echo bike, Spin bike, Treadmill, Stair climber, Cross trainer,
Elliptical, Swim, Skipping, Skipping rope, Jump rope, Double unders, Single unders,
Sled push, Sled pull, Farmers carry, Farmers walk, Suitcase carry, Overhead carry, Sandbag carry, Sandbag lunges,
Wall balls, Burpees, Burpee broad jumps, Burpee box jumps, Box jumps, Box step ups, Step ups, Broad jumps,
Battle ropes, Ball slams, Medicine ball slams, Tyre flips, Rope climb,
Squats, Air squats, Goblet squats, Front squats, Back squats, Jump squats, Split squats, Bulgarian split squats,
Overhead squats, Pistol squats, Sumo squats, Wall sit, Lunges, Walking lunges, Reverse lunges, Side lunges,
Jumping lunges, Lateral lunges, Calf raises, Glute bridges, Hip thrusts, Hamstring curls, Leg press, Leg extensions,
Leg curls, Deadlifts, Romanian deadlifts, Single leg deadlifts, Sumo deadlifts, Good mornings,
Kettlebell swings, Kettlebell snatches, Kettlebell cleans, Kettlebell press, Turkish get ups, Halos,
Cleans, Power cleans, Hang cleans, Clean and jerk, Clean and press, Snatches, Dumbbell snatches, Thrusters,
Dumbbell thrusters, Devil's press, Man makers, Push press, Push jerk, High pulls,
Push ups, Press ups, Diamond push ups, Incline push ups, Decline push ups, Knee push ups, Pike push ups,
Handstand push ups, Handstand hold, Bench press, Dumbbell press, Chest press, Chest flys, Incline press, Floor press,
Shoulder press, Overhead press, Military press, Arnold press, Lateral raises, Front raises, Upright rows, Face pulls,
Shrugs, Dips, Tricep dips, Tricep extensions, Tricep pushdowns, Skull crushers, Bicep curls, Hammer curls,
Pull ups, Chin ups, Assisted pull ups, Ring rows, Inverted rows, Bent over rows, Dumbbell rows, Renegade rows,
Barbell rows, Seated rows, Lat pulldowns, Dead hang, Muscle ups, Back extensions, Reverse flys,
Plank, Side plank, Left side plank, Right side plank, High plank, Plank jacks, Plank shoulder taps, Shoulder taps,
Sit ups, Crunches, Bicycle crunches, Reverse crunches, Leg raises, Hanging leg raises, Knee raises, Toes to bar,
Knees to elbows, V ups, Hollow hold, Hollow rocks, Dead bugs, Bird dogs, Russian twists, Flutter kicks,
Scissor kicks, Heel taps, Wood chops, Superman, Mountain climbers, Ab wheel, Ab rollouts,
Jumping jacks, Star jumps, High knees, Butt kicks, Bear crawl, Crab walk, Inchworms, Skaters, Lateral shuffles,
Shuttle runs, Tuck jumps, Squat thrusts, Shadow boxing, Punches, Kicks, Punch bag, Boxing, Yoga, Downward dog,
Child's pose, Cobra, Pigeon pose, Foam roll, Hip openers, Arm circles, Leg swings, Breathe
`
  .split(/,|\n/)
  .map((n) => n.trim())
  .filter(Boolean);

// The words spoken that are not step names.
export const PHRASES = { complete: "Workout complete." };

export const fileOf = (name) => name.toLowerCase().replace(/'/g, "").replace(/ /g, "-");

// Push-ups, pushups and push up are all the same exercise.
const key = (name) =>
  name
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]/g, "")
    .replace(/s$/, "");
const FILES = new Map(NAMES.map((n) => [key(n), fileOf(n)]));

// The clip that speaks a step's name, or null when there is none.
export const clipFor = (name) => FILES.get(key(name)) ?? null;

// The same without a count or distance: "10 push-ups" and "Row 500m" have no
// clip of their own, but "Push ups" and "Row" say enough when live speech is
// not available.
export const nearestClipFor = (name) =>
  clipFor(name) ?? clipFor(name.replace(/^\d+\s*x?\s+/i, "").replace(/\s+\d+\s*(m|km|cals?|reps?)?$/i, ""));

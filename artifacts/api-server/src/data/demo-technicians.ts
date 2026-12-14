type ProfileSeed = {
  name: string;
  gender: "woman" | "man";
  age: number;
  years: number;
  price: number;
  jobs: number;
  bio: string;
};

type TradeSeed = {
  slug: string;
  tags: string[];
  profiles: ProfileSeed[];
};

export const rennesNeighborhoods = [
  "Centre",
  "Thabor",
  "Sainte-Thérèse",
  "Villejean",
  "Beaulieu",
  "Cleunay",
  "Bréquigny",
  "Maurepas",
  "Saint-Martin",
  "Le Blosne",
] as const;

const zones = [...rennesNeighborhoods];

const availabilityOptions = [
  "Mon–Sat, 8:00–18:00",
  "Mon–Fri, 9:00–17:00",
  "Mon–Sat, 7:30–16:30",
  "Tue–Sun, 8:00–17:00",
  "Mon–Sat, 9:00–19:00",
];

const responseOptions = [
  "Usually replies within 15 minutes",
  "Usually replies within 30 minutes",
  "Replies in about 1 hour",
  "Usually replies within 2 hours",
  "Replies the same day",
];

const tradeSeeds: Record<string, TradeSeed> = {
  Gardening: {
    slug: "gardening",
    tags: ["Garden maintenance", "Pruning", "Planting", "Lawn care", "Green waste removal"],
    profiles: [
      { name: "Mariana L.", gender: "woman", age: 34, years: 8, price: 40, jobs: 42, bio: "I keep small gardens healthy with careful pruning, seasonal planting, and practical advice for low-maintenance spaces." },
      { name: "Arturo M.", gender: "man", age: 47, years: 21, price: 55, jobs: 176, bio: "I take care of patios and family gardens, from trimming and cleanup to choosing plants that thrive in local weather." },
      { name: "Ximena R.", gender: "woman", age: 28, years: 5, price: 35, jobs: 18, bio: "I help make balconies and compact gardens greener with tidy planting, pruning, and easy-to-follow care plans." },
      { name: "Rafael C.", gender: "man", age: 39, years: 14, price: 48, jobs: 93, bio: "I handle routine garden visits, hedge shaping, lawn care, and cleanup with respect for your home and plants." },
      { name: "Teresa G.", gender: "woman", age: 56, years: 30, price: 60, jobs: 300, bio: "I bring decades of hands-on garden care to pruning, planting, and keeping outdoor spaces neat throughout the year." },
    ],
  },
  Cleaning: {
    slug: "cleaning",
    tags: ["Regular home cleaning", "Deep cleaning", "Kitchen cleaning", "Bathroom cleaning", "Move-in cleaning"],
    profiles: [
      { name: "Berenice S.", gender: "woman", age: 32, years: 9, price: 35, jobs: 58, bio: "I provide dependable home cleaning, paying close attention to kitchens, bathrooms, and the details that make a space feel fresh." },
      { name: "Manuel T.", gender: "man", age: 44, years: 18, price: 45, jobs: 152, bio: "I help families with regular and deep cleaning, working carefully around furniture, pets, and household routines." },
      { name: "Paola V.", gender: "woman", age: 26, years: 4, price: 30, jobs: 15, bio: "I offer thorough cleaning for apartments and homes, with clear timing and a checklist tailored to each visit." },
      { name: "Lucía N.", gender: "woman", age: 51, years: 27, price: 50, jobs: 286, bio: "I specialize in careful deep cleans and move-in visits, leaving surfaces, floors, and bathrooms ready to use." },
      { name: "Jorge D.", gender: "man", age: 37, years: 12, price: 40, jobs: 81, bio: "I keep homes orderly with reliable weekly cleaning and extra attention to the areas used most every day." },
    ],
  },
  Plumbing: {
    slug: "plumbing",
    tags: ["Leak repair", "Faucet installation", "Drain clearing", "Toilet repair", "Water heater service"],
    profiles: [
      { name: "Diego R.", gender: "man", age: 30, years: 7, price: 70, jobs: 51, bio: "I diagnose leaks and fixture problems, explain the repair before starting, and clean up after the work is done." },
      { name: "Nancy C.", gender: "woman", age: 42, years: 19, price: 85, jobs: 189, bio: "I handle faucets, toilets, drains, and small water-heater repairs with an emphasis on lasting, well-explained fixes." },
      { name: "Iván M.", gender: "man", age: 25, years: 3, price: 65, jobs: 12, bio: "I take on everyday plumbing repairs, from a dripping tap to a slow drain, and keep customers updated throughout the visit." },
      { name: "Karla P.", gender: "woman", age: 36, years: 13, price: 78, jobs: 104, bio: "I repair common plumbing issues in homes and apartments, including valves, fixtures, and hidden leaks." },
      { name: "Sergio A.", gender: "man", age: 58, years: 30, price: 95, jobs: 298, bio: "I bring long experience to plumbing diagnosis and repairs, with careful work on pipes, drains, and household fixtures." },
    ],
  },
  Painting: {
    slug: "painting",
    tags: ["Interior painting", "Wall preparation", "Touch-ups", "Trim painting", "Waterproof coating"],
    profiles: [
      { name: "Álvaro G.", gender: "man", age: 33, years: 10, price: 65, jobs: 64, bio: "I prepare surfaces properly and paint interior rooms with clean edges, protected floors, and an even finish." },
      { name: "Fernanda L.", gender: "woman", age: 29, years: 6, price: 60, jobs: 34, bio: "I refresh bedrooms and living spaces with careful wall preparation, neat trim work, and colors chosen with you." },
      { name: "Ramón V.", gender: "man", age: 50, years: 28, price: 85, jobs: 261, bio: "I handle full-room repaints and detailed touch-ups, taking time to cover furniture and leave straight, lasting finishes." },
      { name: "Diana H.", gender: "woman", age: 40, years: 17, price: 75, jobs: 137, bio: "I paint homes and small businesses, including patching, sanding, and finish coats suited to each surface." },
      { name: "Luis E.", gender: "man", age: 24, years: 2, price: 55, jobs: 9, bio: "I take on small painting jobs and touch-ups, keeping the work area protected and the schedule clear." },
    ],
  },
  Carpentry: {
    slug: "carpentry",
    tags: ["Furniture repair", "Cabinet adjustment", "Shelf installation", "Door repair", "Custom shelving"],
    profiles: [
      { name: "Evelyn R.", gender: "woman", age: 35, years: 12, price: 70, jobs: 77, bio: "I repair furniture and cabinets, install shelves, and make careful adjustments that help pieces work smoothly again." },
      { name: "Mateo C.", gender: "man", age: 27, years: 5, price: 60, jobs: 26, bio: "I build and install practical shelves and storage, measuring carefully and keeping the finished work tidy." },
      { name: "Gabriela A.", gender: "woman", age: 48, years: 25, price: 90, jobs: 243, bio: "I work on doors, cabinets, and furniture repairs, with practical solutions for everyday wear and older homes." },
      { name: "Tomás S.", gender: "man", age: 41, years: 18, price: 80, jobs: 149, bio: "I install custom shelving and repair wood fixtures, focusing on accurate measurements and a clean fit." },
      { name: "Rocío M.", gender: "woman", age: 31, years: 8, price: 68, jobs: 46, bio: "I restore and adjust household furniture, replace hardware, and make small carpentry improvements around the home." },
    ],
  },
  Remodeling: {
    slug: "remodeling",
    tags: ["Kitchen updates", "Bathroom updates", "Tile replacement", "Drywall repair", "Small renovations"],
    profiles: [
      { name: "Esteban D.", gender: "man", age: 38, years: 15, price: 95, jobs: 118, bio: "I coordinate small home updates, from replacing damaged tile to refreshing kitchens and bathrooms." },
      { name: "Marisol P.", gender: "woman", age: 45, years: 22, price: 115, jobs: 214, bio: "I help homeowners plan and complete compact renovations with clear steps, realistic timelines, and careful finishes." },
      { name: "Omar V.", gender: "man", age: 29, years: 8, price: 85, jobs: 63, bio: "I take on small renovation projects, including drywall, tile, and fixture updates, and keep the space organized." },
      { name: "Silvia N.", gender: "woman", age: 53, years: 30, price: 130, jobs: 292, bio: "I have extensive experience with bathroom and kitchen improvements, coordinating details from preparation through cleanup." },
      { name: "Ricardo J.", gender: "man", age: 33, years: 11, price: 100, jobs: 87, bio: "I handle practical home renovations and repairs, explaining material choices and next steps before work begins." },
    ],
  },
  "A/C & Climate": {
    slug: "climate",
    tags: ["Mini-split service", "Filter cleaning", "Thermostat setup", "Ventilation check", "Seasonal maintenance"],
    profiles: [
      { name: "Cecilia A.", gender: "woman", age: 37, years: 14, price: 85, jobs: 96, bio: "I maintain residential mini-split systems, clean filters, and check airflow so rooms stay comfortable." },
      { name: "Marco L.", gender: "man", age: 31, years: 9, price: 80, jobs: 55, bio: "I service home air-conditioning units and explain maintenance options in plain language before starting." },
      { name: "Brenda T.", gender: "woman", age: 27, years: 5, price: 75, jobs: 23, bio: "I help with seasonal A/C cleaning, basic checks, and thermostat setup for apartments and homes." },
      { name: "Hugo R.", gender: "man", age: 49, years: 27, price: 105, jobs: 274, bio: "I diagnose common cooling and ventilation issues and complete careful maintenance visits for household systems." },
      { name: "Claudia M.", gender: "woman", age: 56, years: 30, price: 115, jobs: 300, bio: "I bring decades of experience to home climate systems, from routine maintenance to practical troubleshooting." },
    ],
  },
  Electrical: {
    slug: "electrical",
    tags: ["Outlet installation", "Light fixture repair", "Switch replacement", "Breaker checks", "Ceiling fan installation"],
    profiles: [
      { name: "José F.", gender: "man", age: 28, years: 7, price: 70, jobs: 44, bio: "I install outlets and light fixtures, check common electrical faults, and explain any safety concerns clearly." },
      { name: "Miriam C.", gender: "woman", age: 39, years: 17, price: 85, jobs: 142, bio: "I handle home electrical repairs and fixture installations with careful testing and a clean finish." },
      { name: "Gerardo S.", gender: "man", age: 52, years: 30, price: 95, jobs: 299, bio: "I troubleshoot household electrical issues, replace switches and breakers, and make safety the first priority." },
      { name: "Alejandra V.", gender: "woman", age: 33, years: 11, price: 75, jobs: 79, bio: "I install fans, switches, and lighting, and give customers a clear explanation of the work completed." },
      { name: "Fabián P.", gender: "man", age: 24, years: 2, price: 65, jobs: 5, bio: "I take on small electrical jobs and fixture replacements, following safe practices and keeping customers informed." },
    ],
  },
  Repairs: {
    slug: "repairs",
    tags: ["Door and lock fixes", "Wall patching", "Furniture assembly", "Curtain installation", "Small home repairs"],
    profiles: [
      { name: "Alicia M.", gender: "woman", age: 43, years: 20, price: 58, jobs: 187, bio: "I take care of everyday home fixes, from wall patches and loose handles to curtain and shelf installation." },
      { name: "Carlos N.", gender: "man", age: 34, years: 12, price: 52, jobs: 88, bio: "I help with furniture assembly and small household repairs, arriving prepared and leaving the area tidy." },
      { name: "Verónica J.", gender: "woman", age: 30, years: 8, price: 48, jobs: 42, bio: "I handle practical repair lists around the home, including doors, fittings, wall patching, and installations." },
      { name: "Andrés D.", gender: "man", age: 47, years: 25, price: 68, jobs: 263, bio: "I bring broad repair experience to homes and apartments, with straightforward advice and careful follow-through." },
      { name: "Nora E.", gender: "woman", age: 26, years: 4, price: 45, jobs: 14, bio: "I take on small repairs and installations, making sure each task is finished neatly and works as expected." },
    ],
  },
  "General repairs": {
    slug: "general-repairs",
    tags: ["Small home repairs", "Door and lock fixes", "Furniture assembly", "Wall patching", "Fixture installation"],
    profiles: [
      { name: "Elena Q.", gender: "woman", age: 38, years: 16, price: 55, jobs: 126, bio: "I take care of home repair lists, from loose fittings and wall patches to furniture assembly and small installations." },
      { name: "Francisco B.", gender: "man", age: 46, years: 24, price: 65, jobs: 231, bio: "I handle a wide range of small home repairs and explain the options before beginning each job." },
      { name: "Jimena T.", gender: "woman", age: 25, years: 3, price: 45, jobs: 11, bio: "I help with everyday repairs and installations, working carefully and keeping the schedule easy to follow." },
      { name: "Vicente O.", gender: "man", age: 53, years: 30, price: 70, jobs: 297, bio: "I bring broad hands-on experience to household repairs, from doors and fixtures to furniture and wall repairs." },
      { name: "Alma C.", gender: "woman", age: 31, years: 9, price: 50, jobs: 67, bio: "I complete small home fixes with a tidy finish, clear communication, and respect for your space." },
    ],
  },
  Masonry: {
    slug: "masonry",
    tags: ["Brick and block repair", "Grout repair", "Small plaster jobs", "Concrete patching", "Tile setting"],
    profiles: [
      { name: "Martín P.", gender: "man", age: 36, years: 13, price: 80, jobs: 92, bio: "I repair small sections of brickwork, plaster, and grout, matching the finish as closely as possible." },
      { name: "Laura G.", gender: "woman", age: 32, years: 9, price: 75, jobs: 57, bio: "I take on tile and plaster repairs in kitchens, bathrooms, and patios with careful measurements and cleanup." },
      { name: "Enrique B.", gender: "man", age: 55, years: 30, price: 105, jobs: 300, bio: "I handle masonry repairs and small concrete jobs, bringing long experience to homes and neighborhood businesses." },
      { name: "Adriana H.", gender: "woman", age: 27, years: 5, price: 70, jobs: 29, bio: "I repair cracked plaster, replace loose tile, and complete small masonry jobs with clear communication." },
      { name: "Rubén S.", gender: "man", age: 44, years: 22, price: 95, jobs: 201, bio: "I work on brick, block, and concrete repairs, checking the cause of damage before recommending a fix." },
    ],
  },
};

export const demoTechnicians = Object.entries(tradeSeeds).flatMap(([trade, seed], tradeIndex) =>
  seed.profiles.map((profile, profileIndex) => {
    const imageKey = `ichamba-demo-${seed.slug}-${profileIndex + 1}`;
    const tags = Array.from({ length: 4 }, (_, offset) =>
      seed.tags[(profileIndex + offset) % seed.tags.length],
    );

    return {
      demoKey: imageKey,
      imageKey,
      firstName: profile.name,
      trade,
      zone: zones[(tradeIndex * 5 + profileIndex) % zones.length],
      yearsExperience: profile.years,
      startingPriceMxn: profile.price,
      description: profile.bio,
      serviceTags: tags,
      availability: availabilityOptions[(tradeIndex + profileIndex) % availabilityOptions.length],
      responseTime: responseOptions[(tradeIndex * 2 + profileIndex) % responseOptions.length],
      demoCompletedJobs: profile.jobs,
      identityVerified: (tradeIndex + profileIndex) % 5 === 1 || (tradeIndex + profileIndex) % 5 === 4,
      gender: profile.gender,
      portraitAge: profile.age,
    };
  }),
);

export const demoReviewComments: Record<string, string[]> = {
  Gardening: [
    "The garden looks neat, and the pruning was done with care.",
    "Arrived on time and left the patio clean after the visit.",
    "Helped me choose plants that work well in this sunny spot.",
    "Clear estimate, careful work, and everything was tidied up.",
    "My plants look healthier after a thoughtful maintenance visit.",
  ],
  Cleaning: [
    "The kitchen and bathrooms were spotless, and the timing was clear.",
    "Very thorough work and respectful of our home and pets.",
    "The apartment felt fresh, and all the agreed areas were covered.",
    "Arrived prepared and left everything tidy after the deep clean.",
    "Easy to coordinate and careful with the furniture.",
  ],
  Plumbing: [
    "The leak was fixed, and the cause was explained before the repair.",
    "Arrived on time and tested everything before wrapping up.",
    "The drain is working again, and the work area was left clean.",
    "Fair estimate and a careful repair that solved the problem.",
    "Explained the options clearly and replaced the fixture neatly.",
  ],
  Painting: [
    "The walls look even, and the floors were protected throughout.",
    "Clean edges and no paint left on the furniture or trim.",
    "The room looks refreshed, and the cleanup was excellent.",
    "Good communication and a tidy finish on the touch-ups.",
    "The color looks great, and the preparation made a difference.",
  ],
  Carpentry: [
    "The shelf is level and secure, and the measurements were precise.",
    "Fixed the cabinet door quickly and cleaned up the sawdust.",
    "The furniture feels sturdy again, with a neat finish.",
    "Arrived with the right tools and explained the repair clearly.",
    "The new storage fits perfectly in the space.",
  ],
  Remodeling: [
    "The tile repair blends in well, and the plan was clear from the start.",
    "Kept the work area organized and finished within the agreed time.",
    "The bathroom update looks great, with careful attention to detail.",
    "Good communication about materials and next steps.",
    "A practical renovation with a clean and professional finish.",
  ],
  "A/C & Climate": [
    "The unit is cooling better after the cleaning and airflow check.",
    "Explained the maintenance clearly and left the area tidy.",
    "The visit was on time, and the thermostat now works correctly.",
    "Careful service and helpful advice for keeping the system clean.",
    "Found the issue quickly and walked me through the fix.",
  ],
  Electrical: [
    "The new light fixture works perfectly, and the area was left clean.",
    "Checked everything carefully and explained the safety steps.",
    "The switch is fixed, and the visit was quick and professional.",
    "Clear estimate and a neat installation of the ceiling fan.",
    "Arrived on time and tested the outlets before leaving.",
  ],
  Repairs: [
    "The door closes smoothly again, and the repair was neatly done.",
    "Finished the whole list and put everything back in place.",
    "The wall patch is smooth and ready for paint.",
    "Friendly, punctual, and careful around the furniture.",
    "Installed the curtain rods straight and cleaned up afterward.",
  ],
  "General repairs": [
    "The door closes smoothly again, and the repair was neatly done.",
    "Finished the whole list and put everything back in place.",
    "The wall patch is smooth and ready for paint.",
    "Friendly, punctual, and careful around the furniture.",
    "Installed the curtain rods straight and cleaned up afterward.",
  ],
  Masonry: [
    "The loose tile is secure again, and the grout matches nicely.",
    "Repaired the plaster carefully and left the floor clean.",
    "The small concrete patch is solid and neatly finished.",
    "Explained the cause of the crack before starting the repair.",
    "Good communication and a careful match with the existing wall.",
  ],
};

export const demoJobDescriptions: Record<string, string[]> = {
  Gardening: ["Pruned the front shrubs and cleared the clippings.", "Refreshed the balcony planters and checked the soil.", "Mowed and edged the small lawn.", "Trimmed the hedge and tidied the patio.", "Planted seasonal flowers along the walkway."],
  Cleaning: ["Completed a deep clean of the kitchen and bathroom.", "Cleaned a two-bedroom apartment before move-in.", "Handled the regular home cleaning visit.", "Cleaned the oven, counters, and kitchen floor.", "Deep-cleaned the shower and bathroom tile."],
  Plumbing: ["Repaired a leaking kitchen faucet and checked the fittings.", "Cleared a slow bathroom drain.", "Replaced a worn toilet fill valve.", "Installed a new shower head and checked for leaks.", "Inspected and repaired a small pipe leak."],
  Painting: ["Prepared and painted one bedroom.", "Touched up hallway walls and trim.", "Patched and repainted a living-room wall.", "Painted the kitchen and protected the cabinets.", "Repainted the front room and cleaned up."],
  Carpentry: ["Adjusted two cabinet doors and replaced the hinges.", "Installed wall shelves in the study.", "Repaired a loose dining chair and tightened the joints.", "Fixed a bedroom door that was sticking.", "Built and installed a small storage shelf."],
  Remodeling: ["Replaced several cracked bathroom tiles.", "Updated kitchen backsplash grout and trim.", "Patched drywall and refreshed a small bathroom.", "Installed a new vanity and finished the surrounding trim.", "Completed a small kitchen refresh and cleanup."],
  "A/C & Climate": ["Cleaned the mini-split filters and checked airflow.", "Serviced a bedroom air-conditioning unit.", "Set up a thermostat and checked the system.", "Inspected ventilation and cleaned the unit.", "Completed seasonal maintenance on a mini-split."],
  Electrical: ["Installed a ceiling light and tested the switch.", "Replaced two outlets and checked the connections.", "Installed a ceiling fan in the bedroom.", "Replaced a faulty light switch.", "Checked a breaker and repaired a loose connection."],
  Repairs: ["Repaired a sticking door and adjusted its latch.", "Assembled a desk and installed curtain rods.", "Patched two small holes in a hallway wall.", "Fixed a loose cabinet handle and bathroom towel bar.", "Installed a mirror and repaired a door handle."],
  "General repairs": ["Adjusted a loose door latch and tightened the hinges.", "Assembled a small cabinet and mounted a shelf.", "Patched two small holes in the hallway wall.", "Repaired a loose cabinet handle and bathroom towel bar.", "Installed a mirror and adjusted a bedroom door."],
  Masonry: ["Repaired loose grout and replaced two bathroom tiles.", "Patched a small section of cracked exterior plaster.", "Repaired a chipped step with concrete patch.", "Repaired a loose brick and matched the mortar.", "Replastered a small section of the kitchen wall."],
};

export const demoClients = [
  { name: "Camille D.", avatarKey: "ichamba-demo-reviewer-1" },
  { name: "Lucas M.", avatarKey: "ichamba-demo-reviewer-2" },
  { name: "Chloé B.", avatarKey: "ichamba-demo-reviewer-3" },
  { name: "Hugo R.", avatarKey: "ichamba-demo-reviewer-4" },
  { name: "Claire L.", avatarKey: "ichamba-demo-reviewer-5" },
  { name: "Thomas P.", avatarKey: "ichamba-demo-reviewer-6" },
  { name: "Inès C.", avatarKey: "ichamba-demo-reviewer-7" },
  { name: "Philippe G.", avatarKey: "ichamba-demo-reviewer-8" },
  { name: "Élodie H.", avatarKey: "ichamba-demo-reviewer-9" },
  { name: "Maxime T.", avatarKey: "ichamba-demo-reviewer-10" },
  { name: "Nathalie V.", avatarKey: "ichamba-demo-reviewer-11" },
  { name: "Julien F.", avatarKey: "ichamba-demo-reviewer-12" },
  { name: "Manon S.", avatarKey: "ichamba-demo-reviewer-1" },
  { name: "Antoine K.", avatarKey: "ichamba-demo-reviewer-2" },
  { name: "Léa N.", avatarKey: "ichamba-demo-reviewer-3" },
  { name: "Romain A.", avatarKey: "ichamba-demo-reviewer-4" },
  { name: "Valérie J.", avatarKey: "ichamba-demo-reviewer-5" },
  { name: "Baptiste E.", avatarKey: "ichamba-demo-reviewer-6" },
  { name: "Sarah Q.", avatarKey: "ichamba-demo-reviewer-7" },
  { name: "Laurent O.", avatarKey: "ichamba-demo-reviewer-8" },
  { name: "Pauline W.", avatarKey: "ichamba-demo-reviewer-9" },
  { name: "Clément Z.", avatarKey: "ichamba-demo-reviewer-10" },
  { name: "Isabelle U.", avatarKey: "ichamba-demo-reviewer-11" },
  { name: "Vincent Y.", avatarKey: "ichamba-demo-reviewer-12" },
] as const;

export const demoPlatformTestimonials = [
  {
    demoKey: "ichamba-demo-testimonial-1",
    authorName: "Marine L.",
    neighborhood: "Thabor",
    avatarKey: "ichamba-demo-testimonial-1",
    stars: 5,
    quote: "Seeing the starting price and real neighborhood reviews upfront took all the stress out of booking a plumber. I got a clear quote within an hour and paid the exact amount agreed.",
    createdAt: "2026-12-08",
  },
  {
    demoKey: "ichamba-demo-testimonial-2",
    authorName: "Sébastien R.",
    neighborhood: "Centre",
    avatarKey: "ichamba-demo-testimonial-2",
    stars: 5,
    quote: "Fast and straightforward. I described a faulty hallway switch in the morning, received a price before anyone came, and the electrician fixed it the next afternoon.",
    createdAt: "2026-12-04",
  },
  {
    demoKey: "ichamba-demo-testimonial-3",
    authorName: "Océane B.",
    neighborhood: "Sainte-Thérèse",
    avatarKey: "ichamba-demo-testimonial-3",
    stars: 5,
    quote: "As a first-time homeowner in Rennes, I loved being able to compare verified local tradespeople without endless phone calls. Everyone I contacted replied clearly and politely.",
    createdAt: "2026-11-27",
  },
  {
    demoKey: "ichamba-demo-testimonial-4",
    authorName: "Guillaume M.",
    neighborhood: "Beaulieu",
    avatarKey: "ichamba-demo-testimonial-4",
    stars: 5,
    quote: "No hidden fees and no surprises at the door. You know who is coming, what they charge, and you pay the technician directly once the job is done.",
    createdAt: "2026-11-19",
  },
  {
    demoKey: "ichamba-demo-testimonial-5",
    authorName: "Amina K.",
    neighborhood: "Villejean",
    avatarKey: "ichamba-demo-testimonial-5",
    stars: 5,
    quote: "We needed shelves mounted and a sticking bedroom door repaired before moving in. Found a carpenter two streets away who finished everything cleanly in one visit.",
    createdAt: "2026-11-10",
  },
  {
    demoKey: "ichamba-demo-testimonial-6",
    authorName: "Nicolas D.",
    neighborhood: "Saint-Martin",
    avatarKey: "ichamba-demo-testimonial-6",
    stars: 4,
    quote: "Simple to use on mobile and much easier to trust than random classified ads. Comparing experience and starting prices side by side saved me hours.",
    createdAt: "2026-10-29",
  },
] as const;

export const demoReviewDates = [
  "2026-02-12", "2026-04-06", "2026-06-18", "2026-09-03", "2026-11-12", "2026-12-02",
];

export const demoRatingSets = [
  [5, 5, 4, 5],
  [5, 4, 5, 5],
  [4, 5, 4, 5],
  [5, 5, 5, 4],
  [5, 4, 4, 5],
];

import type { ProfileData } from "@/lib/types";

export const profile: ProfileData = {
  brand: "KHEVCRAFT",
  name: "King Khevin L. Curso",
  shortName: "King Khevin",
  age: 20,
  address: "Victoria, Laguna",
  currentYear: "3rd Year College",
  school: "Laguna University",
  program: "BSIT in Business Analytics",
  photo: "/profile/khevin.jpg",
  objective:
    "I am a motivated 3rd-year IT student specializing in Business Analytics, eager to learn and continuously improve my skills to adapt to the latest trends in the software development industry.",
  contact: {
    email: "luyahan007@gmail.com",
    facebook: "Khevin Curso",
    facebookUrl: "",
    phone: "09061543611",
    githubUrl: "",
    linkedinUrl: "",
  },
  skills: [
    // Front-End
    { name: "React", category: "Front-End" },
    { name: "HTML", category: "Front-End" },
    { name: "XML", category: "Front-End" },
    { name: "CSS", category: "Front-End" },
    { name: "JavaScript", category: "Front-End" },
    { name: "Dart", category: "Front-End" },
    { name: "TypeScript", category: "Front-End" },
    // Back-End & Database
    { name: "Python", category: "Back-End & Database" },
    { name: "Java", category: "Back-End & Database" },
    { name: "C", category: "Back-End & Database" },
    { name: "SQL", category: "Back-End & Database" },
    { name: "Cloud Database", category: "Back-End & Database" },
  ],
};

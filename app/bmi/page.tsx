import { BmiPage } from "@/components/Bmi";

export const metadata = {
  title: "BMI calculator and chart",
  description: "Free BMI calculator for adults, with WHO and Indian ranges and a healthy weight chart by height.",
};

export default function Page() {
  return <BmiPage />;
}

import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { PassportPage, PageHeader, Section } from '@/components/passport/PassportPage';
import { NextPageCTA } from '@/components/layout/NextPageCTA';
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from '@/components/ui/accordion';
import { Card, CardContent } from '@/components/ui/card';
import { Mail, Phone } from 'lucide-react';

interface FAQ {
  question: string;
  answer: string | ReactNode;
  category: 'travel' | 'events' | 'accommodation' | 'general';
}

const faqs: FAQ[] = [
  {
    category: 'travel',
    question: 'Do I need a passport to travel to Mexico?',
    answer: 'Yes! All US citizens need a valid passport book to fly to Mexico. Mexico does not require 6 months of passport validity — your passport must be valid for your whole stay, though airport e-gates may require 180+ days. If you don\'t have a passport, we recommend applying as soon as possible as processing can take several weeks.',
  },
  {
    category: 'travel',
    question: 'Do I need a visa to visit Mexico?',
    answer: 'US citizens do not need a visa for stays under 180 days. If you\'re traveling from another country, please check the Mexican embassy website for your specific requirements.',
  },
  {
    category: 'travel',
    question: 'What airport do I fly into?',
    answer: 'You\'ll want to fly into Cancun International Airport (airport code: CUN). It\'s the closest major airport to Dreams Playa Mujeres, located about 35-45 minutes from the resort.',
  },
  {
    category: 'travel',
    question: 'How do I get from the airport to the resort?',
    answer: 'Airport transfers to and from the resort are handled by Indian Destination Wedding, our travel agency. Please send them your arrival and departure flight details by February 10, 2027, using the flight form they gave you. Booking your room does not send them your flights.',
  },
  {
    category: 'accommodation',
    question: 'Is there a room block for wedding guests?',
    answer: 'Yes! We have reserved a block of rooms at Dreams Playa Mujeres for our guests. You can book here at https://www.indiandestinationwedding.com/grace-sagar/. We recommend booking early as rooms are limited.',
  },
  {
    category: 'travel',
    question: 'Should I get travel insurance?',
    answer: 'We recommend it. Travel insurance is available through Indian Destination Wedding, our travel agency — please ask them about coverage when you book your room.',
  },
  {
    category: 'accommodation',
    question: 'What is included at the all-inclusive resort?',
    answer: 'Dreams Playa Mujeres is all-inclusive, meaning your room rate covers: all meals at 10+ restaurants, unlimited drinks (including alcohol), room service, pools, beach access, water sports, entertainment, and more!',
  },
  {
    category: 'accommodation',
    question: 'Can I bring my children?',
    answer: 'Yes — kids are welcome at our wedding events! Dreams Playa Mujeres is also a family-friendly resort with activities for all ages, including a kids\' club and water park.',
  },
  {
    category: 'events',
    question: 'What should I wear to each event?',
    answer: (
      <>
        Dress codes vary by event — from resort casual at the welcome dinner to formal Indian attire at the baraat and wedding.
        {' '}
        <Link to="/what-to-wear" className="text-ocean-caribbean hover:text-ocean-deep underline underline-offset-2 transition-colors">
          See our full What to Wear guide
        </Link>
        {' '}
        for outfit ideas, photos, and shopping suggestions.
      </>
    ),
  },
  {
    category: 'events',
    question: 'Can I attend just some of the events?',
    answer: 'Yes — you are welcome to attend whichever events you like. Please note our room block requires a minimum stay of 3 nights.',
  },
  {
    category: 'events',
    question: 'What is a Baraat?',
    answer: 'The Baraat is a traditional Indian wedding procession where the groom arrives in style! It\'s a lively celebration with music and dancing as Sagar makes his way to the wedding venue. Everyone is welcome to join in the dancing!',
  },
  {
    category: 'events',
    question: 'What is a Mehndi & Sangeet?',
    answer: 'Mehndi is a pre-wedding ritual where beautiful henna designs are applied to the bride\'s hands and feet, and guests are welcome to get henna designs too. We are combining it with our Sangeet — a celebratory evening of music, performances, garba dancing, and dinner.',
  },
  {
    category: 'general',
    question: 'What is the weather like in Cancun in April?',
    answer: 'April is one of the best times to visit Cancun! Expect warm, sunny weather with average highs around 82°F (28°C) and lows around 72°F (22°C). Rain is minimal this time of year.',
  },
  {
    category: 'general',
    question: 'Is it safe to travel to Cancun?',
    answer: 'Cancun\'s hotel and resort areas are very safe and welcoming to tourists. The resort is in the exclusive Playa Mujeres gated community. As with any travel, use common sense and stay aware of your surroundings.',
  },
  {
    category: 'general',
    question: 'What currency is used in Mexico?',
    answer: 'The official currency is the Mexican Peso (MXN), but US dollars are widely accepted in tourist areas. Credit cards are accepted at most establishments. ATMs are available at the airport and resort.',
  },
  {
    category: 'general',
    question: 'Are gifts expected?',
    answer: 'Your presence at our destination wedding is the greatest gift! If you\'d like to give a gift, we have a honeymoon fund on our registry page.',
  },
  {
    category: 'general',
    question: 'Who can I contact with questions?',
    answer: 'Feel free to reach out to us directly! Email us at sagarandgrace@gmail.com.',
  },
];

const categories = [
  { id: 'travel', label: 'Travel & Transportation' },
  { id: 'accommodation', label: 'Accommodation' },
  { id: 'events', label: 'Wedding Events' },
  { id: 'general', label: 'General Questions' },
];

export function FaqPage() {
  return (
    <PassportPage pageNumber={7}>
      <PageHeader
        title="FAQ"
        subtitle="Answers to your most common questions"
      />

      <Section>
        {/* FAQ Sections */}
        {categories.map((category, categoryIndex) => (
          <motion.div
            key={category.id}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: categoryIndex * 0.1 }}
            className="mb-12"
          >
            <h2 className="text-2xl md:text-3xl font-heading text-ocean-deep mb-4">
              {category.label}
            </h2>
            
            <Accordion type="single" collapsible>
              {faqs
                .filter((faq) => faq.category === category.id)
                .map((faq, index) => (
                  <AccordionItem key={index} value={`${category.id}-${index}`}>
                    <AccordionTrigger>{faq.question}</AccordionTrigger>
                    <AccordionContent>{faq.answer}</AccordionContent>
                  </AccordionItem>
                ))}
            </Accordion>
          </motion.div>
        ))}

        {/* Contact Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
        >
          <Card className="bg-ocean-deep text-sand-pearl">
            <CardContent className="p-8 text-center">
              <h3 className="text-2xl font-heading mb-4">Still Have Questions?</h3>
              <p className="text-sand-pearl/80 mb-6">
                We're happy to help! Reach out to us anytime.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
                <a 
                  href="mailto:sagarandgrace@gmail.com"
                  className="flex items-center gap-2 text-gold hover:text-gold-light hover:underline transition-colors duration-200"
                >
                  <Mail className="w-5 h-5" />
                  <span>sagarandgrace@gmail.com</span>
                </a>
                <a 
                  href="tel:+5163048498"
                  className="flex items-center gap-2 text-gold hover:text-gold-light hover:underline transition-colors duration-200"
                >
                  <Phone className="w-5 h-5" />
                  <span>(516) 304-8498</span>
                </a>
                <a 
                  href="tel:+6467074647"
                  className="flex items-center gap-2 text-gold hover:text-gold-light hover:underline transition-colors duration-200"
                >
                  <Phone className="w-5 h-5" />
                  <span>(646) 707-4647</span>
                </a>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <NextPageCTA
          nextPath="/registry"
          nextLabel="View the Registry"
          teaser="Wondering about gifts?"
        />
      </Section>
    </PassportPage>
  );
}

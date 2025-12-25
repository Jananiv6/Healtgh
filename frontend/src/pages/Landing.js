import { Link } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { Card, CardContent } from '../components/ui/card';
import { Activity, FileText, Heart, Share2, Shield, Clock } from 'lucide-react';
import { motion } from 'framer-motion';

const features = [
  {
    icon: FileText,
    title: 'Upload Reports',
    description: 'Store all your medical reports securely in one place. Support for PDFs and images.'
  },
  {
    icon: Heart,
    title: 'Track Vitals',
    description: 'Monitor your health vitals over time with beautiful charts and insights.'
  },
  {
    icon: Share2,
    title: 'Share Securely',
    description: 'Grant read-only access to doctors, family, or friends when needed.'
  },
  {
    icon: Shield,
    title: 'Privacy First',
    description: 'Your data is encrypted and protected. You control who sees what.'
  },
  {
    icon: Clock,
    title: 'Access Anytime',
    description: 'Your health records available 24/7, from any device, anywhere.'
  },
  {
    icon: Activity,
    title: 'Health Trends',
    description: 'Visualize your health journey with comprehensive analytics.'
  }
];

const fadeInUp = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.5 }
};

const staggerContainer = {
  animate: {
    transition: {
      staggerChildren: 0.1
    }
  }
};

export default function Landing() {
  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-xl border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
                <Activity className="w-5 h-5 text-primary-foreground" />
              </div>
              <span className="font-semibold text-lg">Health Wallet</span>
            </div>
            <div className="flex items-center gap-3">
              <Link to="/login">
                <Button variant="ghost" data-testid="login-nav-btn">Login</Button>
              </Link>
              <Link to="/register">
                <Button data-testid="register-nav-btn">Get Started</Button>
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="pt-32 pb-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <motion.div 
            className="grid lg:grid-cols-12 gap-12 items-center"
            initial="initial"
            animate="animate"
            variants={staggerContainer}
          >
            {/* Text Content */}
            <motion.div className="lg:col-span-7" variants={fadeInUp}>
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight text-foreground mb-6">
                Your Health Records,{' '}
                <span className="text-primary">Always Within Reach</span>
              </h1>
              <p className="text-lg md:text-xl text-muted-foreground mb-8 max-w-2xl leading-relaxed">
                A digital health wallet that keeps your medical reports, vitals, and health history 
                organized, secure, and shareable. Access your health data anytime, anywhere.
              </p>
              <div className="flex flex-col sm:flex-row gap-4">
                <Link to="/register">
                  <Button size="lg" className="rounded-full px-8" data-testid="get-started-btn">
                    Get Started Free
                  </Button>
                </Link>
                <Link to="/login">
                  <Button size="lg" variant="outline" className="rounded-full px-8" data-testid="sign-in-btn">
                    Sign In
                  </Button>
                </Link>
              </div>
            </motion.div>

            {/* Hero Image */}
            <motion.div className="lg:col-span-5" variants={fadeInUp}>
              <div className="relative">
                <div className="absolute inset-0 bg-gradient-to-r from-primary/20 to-accent/20 rounded-3xl blur-3xl"></div>
                <img
                  src="https://images.unsplash.com/photo-1759503610767-4bb217fa45ed?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NDQ2NDN8MHwxfHNlYXJjaHwxfHxoZWFsdGh5JTIwbGlmZXN0eWxlJTIwaGFwcHklMjBwZXJzb24lMjBvdXRkb29ycyUyMHdlbGxuZXNzfGVufDB8fHx8MTc2NjY2MjE0MHww&ixlib=rb-4.1.0&q=85"
                  alt="Healthy lifestyle"
                  className="relative rounded-3xl shadow-2xl w-full object-cover aspect-[4/3]"
                />
              </div>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-muted/30">
        <div className="max-w-7xl mx-auto">
          <motion.div 
            className="text-center mb-16"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl md:text-4xl font-bold tracking-tight mb-4">
              Everything You Need for Your Health
            </h2>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
              Comprehensive tools to manage, track, and share your health information securely.
            </p>
          </motion.div>

          <motion.div 
            className="grid md:grid-cols-2 lg:grid-cols-3 gap-6"
            initial="initial"
            whileInView="animate"
            viewport={{ once: true }}
            variants={staggerContainer}
          >
            {features.map((feature, index) => {
              const Icon = feature.icon;
              return (
                <motion.div key={index} variants={fadeInUp}>
                  <Card className="h-full border-border hover:border-primary/30 transition-colors card-hover">
                    <CardContent className="p-6">
                      <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mb-4">
                        <Icon className="w-6 h-6 text-primary" />
                      </div>
                      <h3 className="text-xl font-semibold mb-2">{feature.title}</h3>
                      <p className="text-muted-foreground">{feature.description}</p>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </motion.div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl md:text-4xl font-bold tracking-tight mb-6">
              Ready to Take Control of Your Health?
            </h2>
            <p className="text-muted-foreground text-lg mb-8">
              Join thousands of users who trust Health Wallet with their medical records.
            </p>
            <Link to="/register">
              <Button size="lg" className="rounded-full px-10" data-testid="cta-btn">
                Create Your Health Wallet
              </Button>
            </Link>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded bg-primary flex items-center justify-center">
              <Activity className="w-4 h-4 text-primary-foreground" />
            </div>
            <span className="text-sm text-muted-foreground">Health Wallet</span>
          </div>
          <p className="text-sm text-muted-foreground">
            © 2024 Health Wallet. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}

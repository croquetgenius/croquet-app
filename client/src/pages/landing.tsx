import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function Landing() {
  const handleLogin = () => {
    window.location.href = "/api/login";
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="max-w-md w-full space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-bold tracking-tight">Croquet Scoring</h1>
          <p className="text-muted-foreground">
            Track your 9-wicket croquet games with friends
          </p>
        </div>
        
        <Card>
          <CardHeader className="text-center">
            <CardTitle>Welcome to Croquet Scoring</CardTitle>
            <CardDescription>
              Sign in to start tracking your croquet matches and share them with spectators
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3">
              <div className="text-sm text-muted-foreground">
                ✓ Track multiple simultaneous matches
              </div>
              <div className="text-sm text-muted-foreground">
                ✓ Visual field map with wicket positions
              </div>
              <div className="text-sm text-muted-foreground">
                ✓ Share live matches with spectators
              </div>
              <div className="text-sm text-muted-foreground">
                ✓ Manage player deadness states
              </div>
            </div>
            
            <Button 
              onClick={handleLogin}
              className="w-full"
              size="lg"
              data-testid="button-login"
            >
              Sign In to Play
            </Button>
          </CardContent>
        </Card>
        
        <div className="text-center text-xs text-muted-foreground">
          Official 9-wicket croquet scoring following USCA standards
        </div>
      </div>
    </div>
  );
}
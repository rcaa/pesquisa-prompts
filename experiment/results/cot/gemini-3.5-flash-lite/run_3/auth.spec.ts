describe("Authentication", () => {
  beforeEach(() => {
    cy.task("db:seed");
  });

  context("Sign Up", () => {
    it("should allow a user to sign up and complete onboarding", () => {
      cy.visit("/signup");

      cy.getBySel("signup-title").should("contain", "Sign Up");
      cy.getBySel("signup-first-name").type("Test");
      cy.getBySel("signup-last-name").type("User");
      cy.getBySel("signup-username").type("testuser123");
      cy.getBySel("signup-password").type("s3cret");
      cy.getBySel("signup-confirmPassword").type("s3cret");

      cy.getBySel("signup-submit").click();

      // After sign up, user is redirected to signin or logged in and greeted with onboarding
      cy.url().should("include", "/signin");
      cy.login("testuser123", "s3cret");

      // Verify onboarding dialog appears for new users without bank accounts
      cy.getBySel("user-onboarding-dialog").should("be.visible");
      cy.getBySel("user-onboarding-dialog-title").should(
        "contain",
        "Get Started with Real World App"
      );
      cy.getBySel("user-onboarding-next").click();

      // Bank account step
      cy.getBySel("bankaccount-bankName-input").type("First National Bank");
      cy.getBySel("bankaccount-routingNumber-input").type("123456789");
      cy.getBySel("bankaccount-accountNumber-input").type("987654321");
      cy.getBySel("bankaccount-submit").click();

      // Finish onboarding
      cy.getBySel("user-onboarding-dialog-title").should("contain", "Finished");
      cy.getBySel("user-onboarding-next").click();

      // Verify user is landed on home feed
      cy.getBySel("main").should("be.visible");
    });

    it("should display validation errors for invalid sign up input", () => {
      cy.visit("/signup");
      cy.getBySel("signup-submit").should("be.disabled");

      cy.getBySel("signup-first-name").type("T").clear();
      cy.getBySel("signup-username").click();
      cy.getBySel("signup-first-name").should("have.attr", "aria-invalid", "true");
    });
  });

  context("Sign In", () => {
    it("should allow an existing user to sign in and sign out", () => {
      // Seeded default user from database seeding
      const username = "Healthcote92";
      const password = "s3cretPassword";

      cy.visit("/signin");

      cy.getBySel("signin-username").type(username);
      cy.getBySel("signin-password").type(password);
      cy.getBySel("signin-remember-me").find("input").check();
      cy.getBySel("signin-submit").click();

      // Verify successful login redirects to main app feed
      cy.url().should("not.include", "/signin");
      cy.getBySel("sidenav-username").should("contain", username);

      // Sign out workflow
      cy.getBySel("sidenav-signout").click();
      cy.url().should("include", "/signin");
    });

    it("should display error message on invalid credentials", () => {
      cy.visit("/signin");

      cy.getBySel("signin-username").type("nonexistentuser");
      cy.getBySel("signin-password").type("wrongpassword");
      cy.getBySel("signin-submit").click();

      cy.getBySel("signin-error").should("be.visible").and("contain", "Incorrect username or password");
    });

    it("should validate required fields on sign in form", () => {
      cy.visit("/signin");
      cy.getBySel("signin-submit").should("be.disabled");

      cy.getBySel("signin-username").type("test");
      cy.getBySel("signin-password").type("abc");
      // Password length < 4 should keep submit disabled or show validation helper
      cy.getBySel("signin-submit").should("be.disabled");
    });
  });

  context("Route Protection & Session Redirection", () => {
    it("should redirect unauthenticated users to the sign-in page when accessing protected routes", () => {
      cy.visit("/");
      cy.url().should("include", "/signin");
    });
  });
});

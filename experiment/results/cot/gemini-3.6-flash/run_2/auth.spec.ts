describe("User Authentication", () => {
  const defaultPassword = Cypress.env("defaultPassword") || "s3cret";

  beforeEach(() => {
    cy.task("db:seed");
  });

  context("Sign In", () => {
    it("should display form errors when submitting empty or invalid fields", () => {
      cy.visit("/signin");

      // Touch fields to trigger field validation
      cy.getBySel("signin-username").focus().blur();
      cy.get("#username-helper-text").should("contain", "Username is required");

      cy.getBySel("signin-password").type("123").blur();
      cy.get("#password-helper-text").should(
        "contain",
        "Password must contain at least 4 characters"
      );

      // Submit button must remain disabled when form is invalid
      cy.getBySel("signin-submit").should("be.disabled");
    });

    it("should display an error message when providing invalid credentials", () => {
      cy.visit("/signin");

      cy.getBySel("signin-username").type("invalid_user");
      cy.getBySel("signin-password").type("wrongpassword");
      cy.getBySel("signin-submit").click();

      cy.getBySel("signin-error")
        .should("be.visible")
        .and("contain", "Incorrect username or password.");
    });

    it("should successfully sign in with valid credentials and remember me option", () => {
      cy.visit("/signin");

      cy.getBySel("signin-username").type("Heath93");
      cy.getBySel("signin-password").type(defaultPassword);
      cy.getBySel("signin-remember-me").find("input").check();
      cy.getBySel("signin-submit").click();

      cy.location("pathname").should("equal", "/");
      cy.getBySel("sidenav-username").should("be.visible");
    });
  });

  context("Sign Up and Onboarding", () => {
    it("should display validation errors for empty fields and mismatched passwords", () => {
      cy.visit("/signup");

      // Check title visibility
      cy.getBySel("signup-title").should("contain", "Sign Up");

      // Trigger touch validation
      cy.getBySel("signup-first-name").focus().blur();
      cy.get("#firstName-helper-text").should("contain", "First Name is required");

      cy.getBySel("signup-last-name").focus().blur();
      cy.get("#lastName-helper-text").should("contain", "Last Name is required");

      cy.getBySel("signup-username").focus().blur();
      cy.get("#username-helper-text").should("contain", "Username is required");

      // Password matching validation
      cy.getBySel("signup-password").type("password123");
      cy.getBySel("signup-confirmPassword").type("password456").blur();
      cy.get("#confirmPassword-helper-text").should("contain", "Password does not match");

      cy.getBySel("signup-submit").should("be.disabled");
    });

    it("should navigate to sign in page when clicking 'Have an account? Sign In' link", () => {
      cy.visit("/signup");
      cy.contains("Have an account? Sign In").click();
      cy.location("pathname").should("equal", "/signin");
    });

    it("should successfully register a new user and trigger onboarding upon initial sign in", () => {
      const newUser = {
        firstName: "New",
        lastName: "User",
        username: `new_user_${Date.now()}`,
        password: defaultPassword,
      };

      cy.visit("/signup");

      cy.getBySel("signup-first-name").type(newUser.firstName);
      cy.getBySel("signup-last-name").type(newUser.lastName);
      cy.getBySel("signup-username").type(newUser.username);
      cy.getBySel("signup-password").type(newUser.password);
      cy.getBySel("signup-confirmPassword").type(newUser.password);

      cy.getBySel("signup-submit").click();

      // Redirects to sign in page upon successful creation
      cy.location("pathname").should("equal", "/signin");

      // Authenticate with newly created user
      cy.getBySel("signin-username").type(newUser.username);
      cy.getBySel("signin-password").type(newUser.password);
      cy.getBySel("signin-submit").click();

      // Verify onboarding modal opens for a new user without bank accounts
      cy.getBySel("user-onboarding-dialog").should("be.visible");
      cy.getBySel("user-onboarding-dialog-title").should(
        "contain",
        "Get Started with Real World App"
      );
    });
  });

  context("Session & Redirection Guards", () => {
    it("should redirect an unauthenticated user to sign in page when attempting to access protected routes", () => {
      cy.visit("/bankaccounts");
      cy.location("pathname").should("equal", "/signin");

      cy.visit("/settings");
      cy.location("pathname").should("equal", "/signin");
    });

    it("should redirect an authenticated user to home page when visiting signin page", () => {
      cy.loginByApi("Heath93", defaultPassword);
      cy.visit("/signin");
      cy.location("pathname").should("equal", "/");
    });
  });

  context("Sign Out", () => {
    it("should log out the user and clear session", () => {
      cy.loginByXstate("Heath93", defaultPassword);
      cy.visit("/");

      cy.getBySel("sidenav-username").should("be.visible");
      cy.getBySel("sidenav-signout").click();

      cy.location("pathname").should("equal", "/signin");

      // Verify session is cleared and protected routes are no longer accessible
      cy.visit("/");
      cy.location("pathname").should("equal", "/signin");
    });
  });
});

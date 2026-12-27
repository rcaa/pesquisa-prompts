describe("Authentication", () => {
  beforeEach(() => {
    cy.task("db:seed");
  });

  describe("User Sign-in", () => {
    it("should redirect unauthenticated user to signin page when attempting to access a protected route", () => {
      cy.visit("/");
      cy.location("pathname").should("equal", "/signin");
    });

    it("should allow an existing user to sign in successfully", () => {
      cy.visit("/signin");
      cy.getBySel("signin-username").type("Katharina_Bernier");
      cy.getBySel("signin-password").type("s3cret");
      cy.getBySel("signin-submit").click();

      cy.location("pathname").should("equal", "/");
      cy.getBySel("sidenav-username").should("contain", "Katharina_Bernier");
    });

    it("should display an error message when providing incorrect credentials", () => {
      cy.visit("/signin");
      cy.getBySel("signin-username").type("Katharina_Bernier");
      cy.getBySel("signin-password").type("invalidpassword");
      cy.getBySel("signin-submit").click();

      cy.getBySel("signin-error")
        .should("be.visible")
        .and("contain", "Incorrect username or password.");
    });

    it("should display validation errors for empty username and password fields", () => {
      cy.visit("/signin");
      cy.getBySel("signin-username").focus().blur();
      cy.get("#username-helper-text").should("contain", "Username is required");

      cy.getBySel("signin-password").focus().blur();
      cy.get("#password-helper-text").should("contain", "Enter your password");

      cy.getBySel("signin-submit").should("be.disabled");
    });

    it("should display a validation error for passwords shorter than 4 characters", () => {
      cy.visit("/signin");
      cy.getBySel("signin-username").type("Katharina_Bernier");
      cy.getBySel("signin-password").type("123").blur();

      cy.get("#password-helper-text").should(
        "contain",
        "Password must contain at least 4 characters"
      );
      cy.getBySel("signin-submit").should("be.disabled");
    });
  });

  describe("User Sign-up", () => {
    it("should navigate to the sign-up page from the sign-in page", () => {
      cy.visit("/signin");
      cy.getBySel("signup").click();
      cy.location("pathname").should("equal", "/signup");
    });

    it("should allow a new user to sign up and then sign in to trigger onboarding", () => {
      cy.visit("/signup");

      cy.getBySel("signup-first-name").type("Alex");
      cy.getBySel("signup-last-name").type("Morgan");
      cy.getBySel("signup-username").type("AlexMorgan99");
      cy.getBySel("signup-password").type("s3cret");
      cy.getBySel("signup-confirmPassword").type("s3cret");
      cy.getBySel("signup-submit").click();

      cy.location("pathname").should("equal", "/signin");

      cy.getBySel("signin-username").type("AlexMorgan99");
      cy.getBySel("signin-password").type("s3cret");
      cy.getBySel("signin-submit").click();

      cy.getBySel("user-onboarding-dialog").should("be.visible");
      cy.getBySel("user-onboarding-dialog-title").should(
        "contain",
        "Get Started with Real World App"
      );
    });

    it("should display validation errors for required sign-up fields when blurred empty", () => {
      cy.visit("/signup");

      cy.getBySel("signup-first-name").focus().blur();
      cy.get("#firstName-helper-text").should("contain", "First Name is required");

      cy.getBySel("signup-last-name").focus().blur();
      cy.get("#lastName-helper-text").should("contain", "Last Name is required");

      cy.getBySel("signup-username").focus().blur();
      cy.get("#username-helper-text").should("contain", "Username is required");

      cy.getBySel("signup-password").focus().blur();
      cy.get("#password-helper-text").should("contain", "Enter your password");

      cy.getBySel("signup-confirmPassword").focus().blur();
      cy.get("#confirmPassword-helper-text").should("contain", "Confirm your password");

      cy.getBySel("signup-submit").should("be.disabled");
    });

    it("should display a validation error when confirm password does not match password", () => {
      cy.visit("/signup");

      cy.getBySel("signup-first-name").type("Alex");
      cy.getBySel("signup-last-name").type("Morgan");
      cy.getBySel("signup-username").type("AlexMorgan99");
      cy.getBySel("signup-password").type("s3cret");
      cy.getBySel("signup-confirmPassword").type("mismatch").blur();

      cy.get("#confirmPassword-helper-text").should("contain", "Password does not match");
      cy.getBySel("signup-submit").should("be.disabled");
    });
  });

  describe("User Sign-out", () => {
    it("should allow a logged-in user to sign out and prevent access to protected routes", () => {
      cy.loginByApi("Katharina_Bernier", "s3cret");
      cy.visit("/");

      cy.getBySel("sidenav-signout").click();
      cy.location("pathname").should("equal", "/signin");

      cy.visit("/");
      cy.location("pathname").should("equal", "/signin");
    });
  });

  describe("Session Persistence", () => {
    it("should set session cookie and persist login when 'Remember me' is checked", () => {
      cy.visit("/signin");
      cy.getBySel("signin-username").type("Katharina_Bernier");
      cy.getBySel("signin-password").type("s3cret");
      cy.getBySel("signin-remember-me").find("input").check();
      cy.getBySel("signin-submit").click();

      cy.location("pathname").should("equal", "/");
      cy.getCookie("connect.sid").should("exist");
    });
  });
});

describe("Authentication", () => {
  const defaultPassword = Cypress.env("defaultPassword") || "s3cret";

  beforeEach(() => {
    cy.task("db:seed");
  });

  describe("Sign Up", () => {
    it("should navigate to the sign up page from the sign in page", () => {
      cy.visit("/signin");
      cy.getBySel("signup").click();
      cy.location("pathname").should("equal", "/signup");
      cy.getBySel("signup-title").should("be.visible").and("contain", "Sign Up");
    });

    it("should display validation errors for empty and invalid fields", () => {
      cy.visit("/signup");

      // Touch and clear first name
      cy.getBySel("signup-first-name").type("John").clear().blur();
      cy.contains("First Name is required").should("be.visible");

      // Touch and clear last name
      cy.getBySel("signup-last-name").type("Doe").clear().blur();
      cy.contains("Last Name is required").should("be.visible");

      // Touch and clear username
      cy.getBySel("signup-username").type("johndoe").clear().blur();
      cy.contains("Username is required").should("be.visible");

      // Enter short password
      cy.getBySel("signup-password").type("123").blur();
      cy.contains("Password must contain at least 4 characters").should("be.visible");

      // Mismatched confirm password
      cy.getBySel("signup-password").clear().type("password123");
      cy.getBySel("signup-confirmPassword").type("password456").blur();
      cy.contains("Password does not match").should("be.visible");

      // Submit button should remain disabled
      cy.getBySel("signup-submit").should("be.disabled");
    });

    it("should successfully sign up a new user and direct to onboarding", () => {
      const newUser = {
        firstName: "Jane",
        lastName: "Doe",
        username: "jane_doe_test",
        password: "password123",
      };

      cy.visit("/signup");

      cy.getBySel("signup-first-name").type(newUser.firstName);
      cy.getBySel("signup-last-name").type(newUser.lastName);
      cy.getBySel("signup-username").type(newUser.username);
      cy.getBySel("signup-password").type(newUser.password);
      cy.getBySel("signup-confirmPassword").type(newUser.password);

      cy.getBySel("signup-submit").should("not.be.disabled").click();

      // Upon successful sign-up, user is redirected and prompted with onboarding dialog
      cy.getBySel("user-onboarding-dialog").should("be.visible");
      cy.getBySel("user-onboarding-dialog-title").should("contain", "Get Started with Real World App");
    });
  });

  describe("Sign In", () => {
    it("should display validation errors on invalid input", () => {
      cy.visit("/signin");

      // Username required validation
      cy.getBySel("signin-username").type("user").clear().blur();
      cy.contains("Username is required").should("be.visible");

      // Short password validation
      cy.getBySel("signin-password").type("12").blur();
      cy.contains("Password must contain at least 4 characters").should("be.visible");

      cy.getBySel("signin-submit").should("be.disabled");
    });

    it("should display an error message on invalid credentials", () => {
      cy.visit("/signin");

      cy.getBySel("signin-username").type("invalid_user");
      cy.getBySel("signin-password").type("invalid_password");
      cy.getBySel("signin-submit").click();

      cy.getBySel("signin-error")
        .should("be.visible")
        .and("contain", "Incorrect username or password.");
    });

    it("should log in successfully with valid credentials", () => {
      cy.visit("/signin");

      cy.getBySel("signin-username").type("Katharina_Bernier");
      cy.getBySel("signin-password").type(defaultPassword);
      cy.getBySel("signin-submit").click();

      cy.location("pathname").should("equal", "/");
      cy.getBySel("sidenav-username").should("contain", "Katharina_Bernier");
    });

    it("should allow logging in with 'Remember me' option checked", () => {
      cy.visit("/signin");

      cy.getBySel("signin-username").type("Katharina_Bernier");
      cy.getBySel("signin-password").type(defaultPassword);
      cy.getBySel("signin-remember-me").find("input").check();
      cy.getBySel("signin-submit").click();

      cy.location("pathname").should("equal", "/");
      cy.getBySel("sidenav-username").should("be.visible");
    });
  });

  describe("Sign Out", () => {
    it("should allow user to log out from the side navigation", () => {
      cy.login("Katharina_Bernier", defaultPassword);

      cy.getBySel("sidenav-signout").click();

      cy.location("pathname").should("equal", "/signin");
    });
  });

  describe("Session & Protected Routes", () => {
    it("should redirect unauthenticated users to the sign in page when accessing root", () => {
      cy.visit("/");
      cy.location("pathname").should("equal", "/signin");
    });

    it("should prevent access to protected routes after sign out", () => {
      cy.login("Katharina_Bernier", defaultPassword);
      cy.getBySel("sidenav-signout").click();
      cy.location("pathname").should("equal", "/signin");

      // Attempt visiting main app route again
      cy.visit("/");
      cy.location("pathname").should("equal", "/signin");
    });
  });
});

describe("User Authentication", () => {
  beforeEach(() => {
    cy.task("db:seed");
  });

  describe("User Sign Up", () => {
    beforeEach(() => {
      cy.visit("/signup");
    });

    it("should navigate to the sign up page", () => {
      cy.location("pathname").should("equal", "/signup");
      cy.getBySel("signup-title").should("contain", "Sign Up");
    });

    it("should show validation errors when fields are empty or invalid", () => {
      cy.getBySel("signup-first-name").focus().blur();
      cy.get("#firstName-helper-text").should("contain", "First Name is required");

      cy.getBySel("signup-last-name").focus().blur();
      cy.get("#lastName-helper-text").should("contain", "Last Name is required");

      cy.getBySel("signup-username").focus().blur();
      cy.get("#username-helper-text").should("contain", "Username is required");

      cy.getBySel("signup-password").type("12").blur();
      cy.get("#password-helper-text").should(
        "contain",
        "Password must contain at least 4 characters"
      );

      cy.getBySel("signup-submit").should("be.disabled");
    });

    it("should show error when passwords do not match", () => {
      cy.getBySel("signup-first-name").type("Test");
      cy.getBySel("signup-last-name").type("User");
      cy.getBySel("signup-username").type("testuser");
      cy.getBySel("signup-password").type("s3cret");
      cy.getBySel("signup-confirmPassword").type("differentPassword").blur();

      cy.get("#confirmPassword-helper-text").should("contain", "Password does not match");
      cy.getBySel("signup-submit").should("be.disabled");
    });

    it("should successfully register a new user and allow sign in", () => {
      const username = `newuser_${Date.now()}`;
      const password = "password123";

      cy.getBySel("signup-first-name").type("Jane");
      cy.getBySel("signup-last-name").type("Doe");
      cy.getBySel("signup-username").type(username);
      cy.getBySel("signup-password").type(password);
      cy.getBySel("signup-confirmPassword").type(password);

      cy.getBySel("signup-submit").should("not.be.disabled").click();

      cy.location("pathname").should("equal", "/signin");

      cy.getBySel("signin-username").type(username);
      cy.getBySel("signin-password").type(password);
      cy.getBySel("signin-submit").click();

      cy.location("pathname").should("equal", "/");
      cy.getBySel("user-onboarding-dialog").should("be.visible");
    });
  });

  describe("User Sign In", () => {
    beforeEach(() => {
      cy.visit("/signin");
    });

    it("should navigate to sign up page via link", () => {
      cy.getBySel("signup").click();
      cy.location("pathname").should("equal", "/signup");
    });

    it("should show validation errors when fields are blurred empty", () => {
      cy.getBySel("signin-username").focus().blur();
      cy.get("#username-helper-text").should("contain", "Username is required");

      cy.getBySel("signin-password").focus().blur();
      cy.get("#password-helper-text").should("contain", "Enter your password");

      cy.getBySel("signin-submit").should("be.disabled");
    });

    it("should display error message for invalid credentials", () => {
      cy.getBySel("signin-username").type("invalid_user");
      cy.getBySel("signin-password").type("wrongpassword");
      cy.getBySel("signin-submit").click();

      cy.getBySel("signin-error")
        .should("be.visible")
        .and("contain", "Incorrect username or password");
    });

    it("should successfully sign in with valid credentials", () => {
      cy.database("find", "users", {}).then((user: any) => {
        cy.getBySel("signin-username").type(user.username);
        cy.getBySel("signin-password").type(Cypress.env("defaultPassword") || "s3cret");
        cy.getBySel("signin-submit").click();

        cy.location("pathname").should("equal", "/");
        cy.getBySel("sidenav-username").should("contain", user.username);
      });
    });
  });

  describe("Session & Redirection", () => {
    it("should redirect unauthenticated user accessing protected route to sign in", () => {
      cy.visit("/bankaccounts");
      cy.location("pathname").should("equal", "/signin");
    });

    it("should successfully log out signed in user", () => {
      cy.database("find", "users", {}).then((user: any) => {
        cy.login(user.username, Cypress.env("defaultPassword") || "s3cret");

        cy.getBySel("sidenav-signout").click();
        cy.location("pathname").should("equal", "/signin");

        cy.visit("/");
        cy.location("pathname").should("equal", "/signin");
      });
    });
  });
});

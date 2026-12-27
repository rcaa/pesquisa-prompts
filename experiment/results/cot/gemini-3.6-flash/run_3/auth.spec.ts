describe("User Authentication", () => {
  const defaultPassword = Cypress.env("defaultPassword") || "s3cret";
  const existingUsername = "Katharina_Bernier";

  beforeEach(() => {
    cy.task("db:seed");
  });

  describe("Sign In", () => {
    it("should redirect unauthenticated users to the sign-in page when visiting protected routes", () => {
      cy.visit("/");
      cy.location("pathname").should("equal", "/signin");
    });

    it("should allow a valid user to log in and redirect to the home page", () => {
      cy.visit("/signin");

      cy.getBySel("signin-username").type(existingUsername);
      cy.getBySel("signin-password").type(defaultPassword);
      cy.getBySel("signin-submit").should("not.be.disabled").click();

      cy.location("pathname").should("not.equal", "/signin");
      cy.getBySel("sidenav-username").should("be.visible");
    });

    it("should display an error message on invalid username or password", () => {
      cy.visit("/signin");

      cy.getBySel("signin-username").type("InvalidUser");
      cy.getBySel("signin-password").type("wrongpassword");
      cy.getBySel("signin-submit").click();

      cy.getBySel("signin-error")
        .should("be.visible")
        .and("contain", "Incorrect username or password");
    });

    it("should validate required fields on the sign-in form", () => {
      cy.visit("/signin");

      cy.getBySel("signin-username").focus().blur();
      cy.get("#username-helper-text").should("contain", "Username is required");

      cy.getBySel("signin-password").focus().blur();
      cy.get("#password-helper-text").should("contain", "Enter your password");

      cy.getBySel("signin-submit").should("be.disabled");
    });

    it("should validate password minimum length on the sign-in form", () => {
      cy.visit("/signin");

      cy.getBySel("signin-username").type(existingUsername);
      cy.getBySel("signin-password").type("123").blur();

      cy.get("#password-helper-text").should("contain", "Password must contain at least 4 characters");
      cy.getBySel("signin-submit").should("be.disabled");
    });

    it("should navigate to the sign-up page via the link", () => {
      cy.visit("/signin");
      cy.getBySel("signup").click();

      cy.location("pathname").should("equal", "/signup");
      cy.getBySel("signup-title").should("be.visible").and("contain", "Sign Up");
    });
  });

  describe("Sign Up", () => {
    it("should allow a new user to sign up and redirect to the sign-in page", () => {
      const newUser = {
        firstName: "Jane",
        lastName: "Doe",
        username: "janedoe_test",
        password: "password123",
      };

      cy.visit("/signup");

      cy.getBySel("signup-first-name").type(newUser.firstName);
      cy.getBySel("signup-last-name").type(newUser.lastName);
      cy.getBySel("signup-username").type(newUser.username);
      cy.getBySel("signup-password").type(newUser.password);
      cy.getBySel("signup-confirmPassword").type(newUser.password);

      cy.getBySel("signup-submit").should("not.be.disabled").click();

      cy.location("pathname").should("equal", "/signin");

      // Verify new user can sign in with created credentials
      cy.getBySel("signin-username").type(newUser.username);
      cy.getBySel("signin-password").type(newUser.password);
      cy.getBySel("signin-submit").click();

      cy.getBySel("user-onboarding-dialog").should("be.visible");
    });

    it("should validate required fields on the sign-up form", () => {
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

    it("should display error when password and confirm password do not match", () => {
      cy.visit("/signup");

      cy.getBySel("signup-first-name").type("Jane");
      cy.getBySel("signup-last-name").type("Doe");
      cy.getBySel("signup-username").type("janedoe_test");
      cy.getBySel("signup-password").type("password123");
      cy.getBySel("signup-confirmPassword").type("password456").blur();

      cy.get("#confirmPassword-helper-text").should("contain", "Password does not match");
      cy.getBySel("signup-submit").should("be.disabled");
    });
  });

  describe("Sign Out", () => {
    it("should log out an authenticated user and redirect to sign-in page", () => {
      cy.loginByApi(existingUsername, defaultPassword);
      cy.visit("/");

      cy.getBySel("sidenav-signout").click();

      cy.location("pathname").should("equal", "/signin");

      // Verify accessing home page after signout redirects back to signin
      cy.visit("/");
      cy.location("pathname").should("equal", "/signin");
    });
  });
});

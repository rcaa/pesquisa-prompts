describe("User Settings", () => {
  let user: any;

  beforeEach(() => {
    cy.task("db:seed");

    cy.database("find", "users", { username: "Edgar9" }).then((foundUser: any) => {
      user = foundUser;
      cy.loginByApi(user.username);
    });
  });

  it("renders user settings form with initial user details", () => {
    cy.visit("/user/settings");

    cy.getBySel("user-settings-form").should("be.visible");
    cy.getBySel("user-settings-firstName-input").should("have.value", user.firstName);
    cy.getBySel("user-settings-lastName-input").should("have.value", user.lastName);
    cy.getBySel("user-settings-email-input").should("have.value", user.email);
    cy.getBySel("user-settings-phoneNumber-input").should("have.value", user.phoneNumber);
  });

  it("navigates to user settings page from the side navigation menu", () => {
    cy.visit("/");
    cy.getBySel("sidenav-user-settings").click();

    cy.location("pathname").should("equal", "/user/settings");
    cy.getBySel("user-settings-form").should("be.visible");
  });

  it("displays validation errors when fields are empty or formatted incorrectly", () => {
    cy.visit("/user/settings");

    // First Name validation
    cy.getBySel("user-settings-firstName-input").clear().blur();
    cy.get("#user-settings-firstName-input-helper-text").should("contain", "Enter a first name");
    cy.getBySel("user-settings-submit").should("be.disabled");

    // Restore first name and test Last Name validation
    cy.getBySel("user-settings-firstName-input").type(user.firstName);
    cy.getBySel("user-settings-lastName-input").clear().blur();
    cy.get("#user-settings-lastName-input-helper-text").should("contain", "Enter a last name");
    cy.getBySel("user-settings-submit").should("be.disabled");

    // Restore last name and test Email validation (empty)
    cy.getBySel("user-settings-lastName-input").type(user.lastName);
    cy.getBySel("user-settings-email-input").clear().blur();
    cy.get("#user-settings-email-input-helper-text").should("contain", "Enter an email address");
    cy.getBySel("user-settings-submit").should("be.disabled");

    // Email validation (invalid format)
    cy.getBySel("user-settings-email-input").type("invalid-email").blur();
    cy.get("#user-settings-email-input-helper-text").should(
      "contain",
      "Must contain a valid email address"
    );
    cy.getBySel("user-settings-submit").should("be.disabled");

    // Restore email and test Phone Number validation (empty)
    cy.getBySel("user-settings-email-input").clear().type(user.email);
    cy.getBySel("user-settings-phoneNumber-input").clear().blur();
    cy.get("#user-settings-phoneNumber-input-helper-text").should(
      "contain",
      "Enter a phone number"
    );
    cy.getBySel("user-settings-submit").should("be.disabled");

    // Phone Number validation (invalid format)
    cy.getBySel("user-settings-phoneNumber-input").type("abc").blur();
    cy.get("#user-settings-phoneNumber-input-helper-text").should(
      "contain",
      "Phone number is not valid"
    );
    cy.getBySel("user-settings-submit").should("be.disabled");
  });

  it("updates user profile details successfully", () => {
    cy.server();
    cy.route("PATCH", `/users/${user.id}`).as("updateUser");

    cy.visit("/user/settings");

    const updatedUser = {
      firstName: "UpdatedFirstName",
      lastName: "UpdatedLastName",
      email: "updated.email@example.com",
      phoneNumber: "555-019-2834",
    };

    cy.getBySel("user-settings-firstName-input").clear().type(updatedUser.firstName);
    cy.getBySel("user-settings-lastName-input").clear().type(updatedUser.lastName);
    cy.getBySel("user-settings-email-input").clear().type(updatedUser.email);
    cy.getBySel("user-settings-phoneNumber-input").clear().type(updatedUser.phoneNumber);

    cy.getBySel("user-settings-submit").should("not.be.disabled").click();

    cy.wait("@updateUser").its("status").should("equal", 204);

    // Verify updated values persist after page reload
    cy.reload();
    cy.getBySel("user-settings-firstName-input").should("have.value", updatedUser.firstName);
    cy.getBySel("user-settings-lastName-input").should("have.value", updatedUser.lastName);
    cy.getBySel("user-settings-email-input").should("have.value", updatedUser.email);
    cy.getBySel("user-settings-phoneNumber-input").should("have.value", updatedUser.phoneNumber);
  });
});
